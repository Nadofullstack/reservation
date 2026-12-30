import type { DatabaseSync } from 'node:sqlite'
import { transaction } from '../db/database.ts'
import { HttpError } from '../lib/errors.ts'

export type Option = { id: number; name: string }
export type Media = { id: number; kind: 'image' | 'video'; url: string }
export type Service = {
  id: number; name: string; description: string
  active: boolean; options: Option[]; media: Media[]
}
export type ServiceInput = Omit<Service, 'id' | 'media' | 'options'> & {
  options: (Omit<Option, 'id'> & { id?: number })[]
}
type Row = { id: number; name: string; description: string; active: number }

function toService(db: DatabaseSync, row: Row): Service {
  return {
    id: row.id, name: row.name, description: row.description,
    active: row.active === 1,
    options: db.prepare(
      'SELECT id, name FROM service_options WHERE service_id = ? ORDER BY id',
    ).all(row.id) as Option[],
    media: db.prepare(
      `SELECT id, kind, '/uploads/' || filename AS url FROM media WHERE service_id = ? ORDER BY kind, id`,
    ).all(row.id) as Media[],
  }
}

export function listServices(db: DatabaseSync, onlyActive: boolean): Service[] {
  const rows = db.prepare('SELECT * FROM services WHERE active >= ? ORDER BY name').all(onlyActive ? 1 : 0)
  return (rows as Row[]).map((row) => toService(db, row))
}

export function getService(db: DatabaseSync, id: number, onlyActive: boolean): Service {
  const row = db.prepare('SELECT * FROM services WHERE id = ? AND active >= ?').get(id, onlyActive ? 1 : 0)
  if (!row) throw new HttpError(404, "Cette coiffure n'est plus proposée")
  return toService(db, row as Row)
}

export function saveService(db: DatabaseSync, id: number | null, input: ServiceInput): Service {
  return transaction(db, () => {
    const values = [input.name, input.description, input.active ? 1 : 0]
    if (id === null) {
      id = Number(db.prepare(
        'INSERT INTO services (name, description, active, duration_min, price) VALUES (?, ?, ?, 0, 0)',
      ).run(...values).lastInsertRowid)
    } else {
      getService(db, id, false)
      db.prepare(
        'UPDATE services SET name = ?, description = ?, active = ? WHERE id = ?',
      ).run(...values, id)
    }
    // Les options gardent leur id, pour ne pas gêner une cliente en train de réserver.
    const kept = new Set(input.options.map((o) => o.id))
    const existing = getService(db, id, false).options
    for (const old of existing) {
      if (!kept.has(old.id)) db.prepare('DELETE FROM service_options WHERE id = ?').run(old.id)
    }
    for (const o of input.options) {
      if (existing.some((old) => old.id === o.id)) {
        db.prepare('UPDATE service_options SET name = ? WHERE id = ?').run(o.name, o.id!)
      } else {
        db.prepare('INSERT INTO service_options (service_id, name, extra_price, extra_min) VALUES (?, ?, 0, 0)').run(id, o.name)
      }
    }
    return getService(db, id, false)
  })
}
