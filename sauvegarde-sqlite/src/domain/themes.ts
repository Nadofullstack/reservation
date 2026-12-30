import type { DatabaseSync } from 'node:sqlite'
import { transaction } from '../db/database.ts'
import { HttpError } from '../lib/errors.ts'
import { getSettings } from './settings.ts'
import { type Look, suggest } from './theme-presets.ts'
import { formatDate, nowMin } from '../lib/time.ts'

type Row = {
  id: number; name: string; occasion: string | null; look: string; is_default: number
  logo: string | null; banner: string | null; start_date: string | null; end_date: string | null
}
export type ImageSlot = 'logo' | 'banner'

const todayOf = (db: DatabaseSync) => formatDate(nowMin(getSettings(db).timeZone))
const url = (filename: string | null) => (filename ? `/uploads/${filename}` : null)
const frenchDate = (date: string) =>
  new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'long', timeZone: 'UTC' }).format(new Date(date))

function find(db: DatabaseSync, id: number): Row {
  const row = db.prepare('SELECT * FROM themes WHERE id = ?').get(id)
  if (!row) throw new HttpError(404, 'Thème introuvable')
  return row as Row
}
const defaultRow = (db: DatabaseSync) => db.prepare('SELECT * FROM themes WHERE is_default = 1').get() as Row

/**
 * Le thème du jour se déduit des dates : aucun programme n'a besoin de tourner
 * à minuit pour l'activer ou revenir au thème par défaut.
 */
const activeRow = (db: DatabaseSync) =>
  (db.prepare('SELECT * FROM themes WHERE is_default = 0 AND ? BETWEEN start_date AND end_date').get(todayOf(db)) as
    Row | undefined) ?? defaultRow(db)

export function activeTheme(db: DatabaseSync) {
  const row = activeRow(db)
  return {
    ...(JSON.parse(row.look) as Look),
    logoUrl: url(row.logo ?? defaultRow(db).logo), bannerUrl: url(row.banner),
  }
}

export function listThemes(db: DatabaseSync) {
  const today = todayOf(db)
  const activeId = activeRow(db).id
  const rows = db.prepare('SELECT * FROM themes ORDER BY is_default DESC, id').all() as Row[]
  return rows.map((r) => ({
    ...(JSON.parse(r.look) as Look),
    id: r.id, name: r.name, isDefault: r.is_default === 1, isActive: r.id === activeId,
    logoUrl: url(r.logo), bannerUrl: url(r.banner),
    // Une période passée ne compte plus.
    startDate: r.end_date && r.end_date >= today ? r.start_date : null,
    endDate: r.end_date && r.end_date >= today ? r.end_date : null,
    suggestion: suggest(r.occasion, today),
  }))
}
export const themeView = (db: DatabaseSync, id: number) => {
  find(db, id)
  return listThemes(db).find((t) => t.id === id)!
}

export function duplicateTheme(db: DatabaseSync, id: number) {
  const from = find(db, id)
  const name = from.is_default ? 'Nouveau thème' : `${from.name} (copie)`.slice(0, 60)
  const { lastInsertRowid } = db.prepare(
    'INSERT INTO themes (name, occasion, look, is_default, logo, banner) VALUES (?, ?, ?, 0, ?, ?)',
  ).run(name, from.occasion, from.look, from.is_default ? null : from.logo, from.banner)
  return themeView(db, Number(lastInsertRowid))
}

export function updateTheme(db: DatabaseSync, id: number, { name, ...look }: Look & { name: string }) {
  find(db, id)
  db.prepare('UPDATE themes SET name = ?, look = ? WHERE id = ?').run(name, JSON.stringify(look), id)
  return themeView(db, id)
}

export function scheduleTheme(db: DatabaseSync, id: number, period: { startDate: string; endDate: string } | null) {
  transaction(db, () => {
    if (find(db, id).is_default) throw new HttpError(409, "Le thème par défaut s'affiche tout seul en dehors des autres périodes")
    if (period) {
      if (period.endDate < todayOf(db)) throw new HttpError(400, 'Cette période est déjà passée')
      const other = db.prepare(
        'SELECT * FROM themes WHERE id <> ? AND start_date <= ? AND end_date >= ?',
      ).get(id, period.endDate, period.startDate) as Row | undefined
      if (other) {
        throw new HttpError(409,
          `Ces dates chevauchent le thème « ${other.name} », prévu du ${frenchDate(other.start_date!)} au ${frenchDate(other.end_date!)}.`,
          'OVERLAP')
      }
    }
    db.prepare('UPDATE themes SET start_date = ?, end_date = ? WHERE id = ?')
      .run(period?.startDate ?? null, period?.endDate ?? null, id)
  })
  return themeView(db, id)
}

/** Une copie partage les images de l'original : un fichier n'est à supprimer que s'il ne sert plus. */
const unused = (db: DatabaseSync, files: (string | null)[]) =>
  files.filter((f): f is string =>
    f !== null && !db.prepare('SELECT 1 FROM themes WHERE logo = ? OR banner = ?').get(f, f))

/** Change ou retire une image ; renvoie les fichiers devenus inutiles. */
export function setImage(db: DatabaseSync, id: number, slot: ImageSlot, filename: string | null): string[] {
  const old = find(db, id)[slot]
  db.prepare(slot === 'logo' ? 'UPDATE themes SET logo = ? WHERE id = ?' : 'UPDATE themes SET banner = ? WHERE id = ?')
    .run(filename, id)
  return unused(db, [old])
}

export function deleteTheme(db: DatabaseSync, id: number): string[] {
  const row = find(db, id)
  if (row.is_default) throw new HttpError(409, 'Le thème par défaut ne peut pas être supprimé')
  db.prepare('DELETE FROM themes WHERE id = ?').run(id)
  return unused(db, [row.logo, row.banner])
}
