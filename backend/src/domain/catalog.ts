import { type Db, nextId, type ServiceDoc } from '../db/database.ts'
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

const toService = (row: ServiceDoc): Service => ({
  id: row._id, name: row.name, description: row.description, active: row.active,
  options: row.options.map(({ id, name }) => ({ id, name })).sort((a, b) => a.id - b.id),
  // Les photos d'abord, puis les vidéos.
  media: row.media.map(({ id, kind, filename }) => ({ id, kind, url: `/uploads/${filename}` }))
    .sort((a, b) => a.kind.localeCompare(b.kind) || a.id - b.id),
})

export async function listServices(db: Db, onlyActive: boolean): Promise<Service[]> {
  const rows = await db.services.find(onlyActive ? { active: true } : {}).sort({ name: 1 }).toArray()
  return rows.map(toService)
}

export async function getService(db: Db, id: number, onlyActive: boolean): Promise<Service> {
  const row = await db.services.findOne(onlyActive ? { _id: id, active: true } : { _id: id })
  if (!row) throw new HttpError(404, "Cette coiffure n'est plus proposée")
  return toService(row)
}

export async function saveService(db: Db, id: number | null, input: ServiceInput): Promise<Service> {
  // Les options gardent leur id, pour ne pas gêner une cliente en train de réserver.
  const existing = new Set(id === null ? [] : (await getService(db, id, false)).options.map((o) => o.id))
  const options: Option[] = []
  for (const o of input.options) {
    const known = o.id !== undefined && existing.delete(o.id)
    options.push({ id: known ? o.id! : await nextId(db, 'options'), name: o.name })
  }
  const values = { name: input.name, description: input.description, active: input.active, options }
  if (id === null) {
    id = await nextId(db, 'services')
    await db.services.insertOne({ _id: id, ...values, media: [] })
  } else {
    await db.services.updateOne({ _id: id }, { $set: values })
  }
  return getService(db, id, false)
}
