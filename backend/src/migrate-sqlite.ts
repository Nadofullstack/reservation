/**
 * À lancer une seule fois : copie l'ancienne base SQLite (data/salon.db) dans MongoDB.
 * L'ancien fichier est seulement lu. Refuse d'écrire dans une base qui contient déjà des données.
 */
import path from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { connect, type Db } from './db/database.ts'

type Row = Record<string, any>

export async function migrate(file: string, db: Db) {
  const old = new DatabaseSync(file, { readOnly: true })
  const all = (table: string): Row[] => old.prepare(`SELECT * FROM ${table}`).all()
  try {
    const targets = [db.admins, db.services, db.hours, db.closures, db.bookings, db.themes, db.settings, db.counters]
    for (const target of targets) {
      if (await target.findOne()) throw new Error(`La base MongoDB contient déjà des données (${target.collectionName}). Rien n'a été copié.`)
    }
    const options = all('service_options')
    const media = all('media')
    const settings = all('settings')[0]
    // Les anciens prix et durées sont gardés tels quels, même s'ils ne servent plus.
    const data: [{ insertMany: (docs: any[], options: object) => Promise<unknown>; collectionName: string }, Row[]][] = [
      [db.admins, all('admins').map(({ id, ...a }) => ({ _id: id, ...a }))],
      [db.services, all('services').map(({ id, active, ...s }) => ({
        _id: id, ...s, active: active === 1,
        options: options.filter((o) => o.service_id === id).map(({ service_id: _, ...o }) => o),
        media: media.filter((m) => m.service_id === id).map(({ service_id: _, ...m }) => m),
      }))],
      [db.hours, all('opening_hours').map(({ weekday, is_open, ...h }) => ({ _id: weekday, ...h, is_open: is_open === 1 }))],
      [db.closures, all('closures').map(({ id, ...c }) => ({ _id: id, ...c }))],
      [db.bookings, all('bookings').map(({ id, options: names, reminded, ...b }) => (
        { _id: id, ...b, options: JSON.parse(names), reminded: reminded === 1 }
      ))],
      [db.themes, all('themes').map(({ id, look, is_default, ...t }) => (
        { _id: id, ...t, look: JSON.parse(look), is_default: is_default === 1 }
      ))],
      [db.settings, settings ? [{ _id: 1, ...JSON.parse(settings.json) }] : []],
      // Les prochains numéros suivent les anciens.
      [db.counters, ['admins', 'services', 'closures', 'bookings', 'themes', 'media', 'service_options'].map((table) => ({
        _id: table === 'service_options' ? 'options' : table,
        last: Math.max(0, ...all(table).map((r) => Number(r.id))),
      }))],
    ]
    // Tout est copié, ou rien.
    await db.client.withSession((session) => session.withTransaction(async () => {
      for (const [target, rows] of data) if (rows.length) await target.insertMany(rows, { session })
    }))
    return Object.fromEntries(data.map(([target, rows]) => [target.collectionName, rows.length]))
  } finally {
    old.close()
  }
}

if (import.meta.main) {
  const db = await connect(process.env.MONGO_URI)
  try {
    console.table(await migrate(path.resolve(process.env.DATA_DIR ?? './data', 'salon.db'), db))
    console.log('Copie terminée. Les admins doivent se reconnecter.')
  } finally {
    await db.close()
  }
}
