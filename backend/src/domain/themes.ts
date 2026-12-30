import { type Db, nextId, type ThemeDoc, transaction } from '../db/database.ts'
import { HttpError } from '../lib/errors.ts'
import { getSettings } from './settings.ts'
import { type Look, suggest } from './theme-presets.ts'
import { formatDate, nowMin } from '../lib/time.ts'

export type ImageSlot = 'logo' | 'banner'

const todayOf = async (db: Db) => formatDate(nowMin((await getSettings(db)).timeZone))
const url = (filename: string | null) => (filename ? `/uploads/${filename}` : null)
const frenchDate = (date: string) =>
  new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'long', timeZone: 'UTC' }).format(new Date(date))

async function find(db: Db, id: number): Promise<ThemeDoc> {
  const row = await db.themes.findOne({ _id: id })
  if (!row) throw new HttpError(404, 'Thème introuvable')
  return row
}
const defaultRow = async (db: Db) => (await db.themes.findOne({ is_default: true }))!

/**
 * Le thème du jour se déduit des dates : aucun programme n'a besoin de tourner
 * à minuit pour l'activer ou revenir au thème par défaut.
 */
const plannedRow = (db: Db, today: string) =>
  db.themes.findOne({ is_default: false, start_date: { $lte: today }, end_date: { $gte: today } })

export async function activeTheme(db: Db) {
  const [planned, base] = await Promise.all([plannedRow(db, await todayOf(db)), defaultRow(db)])
  const row = planned ?? base
  return { ...row.look, logoUrl: url(row.logo ?? base.logo), bannerUrl: url(row.banner) }
}

export async function listThemes(db: Db) {
  const today = await todayOf(db)
  const [planned, rows] = await Promise.all([
    plannedRow(db, today), db.themes.find().sort({ is_default: -1, _id: 1 }).toArray(),
  ])
  return rows.map((r) => ({
    ...r.look,
    id: r._id, name: r.name, isDefault: r.is_default, isActive: planned ? r._id === planned._id : r.is_default,
    logoUrl: url(r.logo), bannerUrl: url(r.banner),
    // Une période passée ne compte plus.
    startDate: r.end_date && r.end_date >= today ? r.start_date : null,
    endDate: r.end_date && r.end_date >= today ? r.end_date : null,
    suggestion: suggest(r.occasion, today),
  }))
}
export async function themeView(db: Db, id: number) {
  const theme = (await listThemes(db)).find((t) => t.id === id)
  if (!theme) throw new HttpError(404, 'Thème introuvable')
  return theme
}

export async function duplicateTheme(db: Db, id: number) {
  const from = await find(db, id)
  const copyId = await nextId(db, 'themes')
  await db.themes.insertOne({
    ...from, _id: copyId, is_default: false, start_date: null, end_date: null,
    name: from.is_default ? 'Nouveau thème' : `${from.name} (copie)`.slice(0, 60),
    logo: from.is_default ? null : from.logo,
  })
  return themeView(db, copyId)
}

export async function updateTheme(db: Db, id: number, { name, ...look }: Look & { name: string }) {
  await db.themes.updateOne({ _id: id }, { $set: { name, look } })
  return themeView(db, id)
}

export async function scheduleTheme(db: Db, id: number, period: { startDate: string; endDate: string } | null) {
  const today = await todayOf(db)
  await transaction(db, 'themes', async (session) => {
    const theme = await db.themes.findOne({ _id: id }, { session })
    if (!theme) throw new HttpError(404, 'Thème introuvable')
    if (theme.is_default) throw new HttpError(409, "Le thème par défaut s'affiche tout seul en dehors des autres périodes")
    if (period) {
      if (period.endDate < today) throw new HttpError(400, 'Cette période est déjà passée')
      const other = await db.themes.findOne(
        { _id: { $ne: id }, start_date: { $lte: period.endDate }, end_date: { $gte: period.startDate } }, { session },
      )
      if (other) {
        throw new HttpError(409,
          `Ces dates chevauchent le thème « ${other.name} », prévu du ${frenchDate(other.start_date!)} au ${frenchDate(other.end_date!)}.`,
          'OVERLAP')
      }
    }
    await db.themes.updateOne(
      { _id: id }, { $set: { start_date: period?.startDate ?? null, end_date: period?.endDate ?? null } }, { session },
    )
  })
  return themeView(db, id)
}

/** Une copie partage les images de l'original : un fichier n'est à supprimer que s'il ne sert plus. */
async function unused(db: Db, files: (string | null)[]): Promise<string[]> {
  const result: string[] = []
  for (const f of files) {
    if (f !== null && !(await db.themes.findOne({ $or: [{ logo: f }, { banner: f }] }))) result.push(f)
  }
  return result
}

/** Change ou retire une image ; renvoie les fichiers devenus inutiles. */
export async function setImage(db: Db, id: number, slot: ImageSlot, filename: string | null): Promise<string[]> {
  const old = await db.themes.findOneAndUpdate(
    { _id: id }, { $set: slot === 'logo' ? { logo: filename } : { banner: filename } }, { returnDocument: 'before' },
  )
  if (!old) throw new HttpError(404, 'Thème introuvable')
  return unused(db, [old[slot]])
}

export async function deleteTheme(db: Db, id: number): Promise<string[]> {
  const row = await find(db, id)
  if (row.is_default) throw new HttpError(409, 'Le thème par défaut ne peut pas être supprimé')
  await db.themes.deleteOne({ _id: id })
  return unused(db, [row.logo, row.banner])
}
