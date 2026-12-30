import { type ClientSession, type Collection, MongoClient } from 'mongodb'
import type { Settings } from '../domain/settings.ts'
import { type Look, PRESETS } from '../domain/theme-presets.ts'

export type AdminDoc = { _id: number; email: string; password_hash: string }
export type SessionDoc = { _id: string; admin_id: number; expires_at: Date }
export type OptionDoc = { id: number; name: string }
export type MediaDoc = { id: number; kind: 'image' | 'video'; filename: string }
/** Les options, photos et vidéos sont rangées dans la coiffure. */
export type ServiceDoc = {
  _id: number; name: string; description: string; active: boolean; options: OptionDoc[]; media: MediaDoc[]
}
/** _id : jour de la semaine, 0 = dimanche. */
export type HoursDoc = { _id: number; is_open: boolean; open_min: number; close_min: number }
export type ClosureDoc = { _id: number; start_date: string; end_date: string; reason: string }
export type Status = 'pending' | 'confirmed' | 'refused' | 'cancelled' | 'expired' | 'done' | 'no_show'
/**
 * start_min : minutes « heure du salon » (voir time.ts). Le nom de la coiffure est copié
 * pour que l'historique ne change pas quand l'admin la modifie.
 */
export type BookingDoc = {
  _id: number; token: string; service_id: number | null; service_name: string; options: string[]
  name: string; phone: string; message: string; start_min: number
  status: Status; reason: string; created_at: string; reminded: boolean
}
export type ThemeDoc = {
  _id: number; name: string; occasion: string | null; look: Look; is_default: boolean
  logo: string | null; banner: string | null; start_date: string | null; end_date: string | null
}
export type SettingsDoc = Settings & { _id: 1 }

export type Db = {
  client: MongoClient
  admins: Collection<AdminDoc>
  sessions: Collection<SessionDoc>
  services: Collection<ServiceDoc>
  hours: Collection<HoursDoc>
  closures: Collection<ClosureDoc>
  bookings: Collection<BookingDoc>
  themes: Collection<ThemeDoc>
  settings: Collection<SettingsDoc>
  /** Dernier numéro attribué par type d'élément. */
  counters: Collection<{ _id: string; last: number }>
  locks: Collection<{ _id: Lock; uses: number }>
  close: () => Promise<void>
}
type Lock = 'bookings' | 'themes'

/** Se connecte sans rien écrire. Le nom de la base est dans l'adresse (…mongodb.net/reservation). */
export async function connect(uri: string | undefined): Promise<Db> {
  if (!uri) throw new Error('MONGO_URI manque dans backend/.env (voir .env.example).')
  if (!/^mongodb(\+srv)?:\/\/[^/]+\/[^/?]+/.test(uri)) {
    throw new Error("MONGO_URI doit se terminer par le nom de la base, par exemple …mongodb.net/reservation")
  }
  const client = new MongoClient(uri, { serverSelectionTimeoutMS: 15_000, ignoreUndefined: true })
  try {
    await client.connect()
  } catch (error) {
    await client.close()
    throw error
  }
  const db = client.db()
  return {
    client,
    admins: db.collection('admins'), sessions: db.collection('sessions'), services: db.collection('services'),
    hours: db.collection('opening_hours'), closures: db.collection('closures'), bookings: db.collection('bookings'),
    themes: db.collection('themes'), settings: db.collection('settings'),
    counters: db.collection('counters'), locks: db.collection('locks'),
    close: () => client.close(),
  }
}

/** Se connecte, puis crée les index et les données de départ s'ils manquent. */
export async function openDb(uri: string | undefined): Promise<Db> {
  const db = await connect(uri)
  try {
    await prepare(db)
    return db
  } catch (error) {
    await db.close()
    throw error
  }
}

async function prepare(db: Db) {
  await Promise.all([
    db.admins.createIndex({ email: 1 }, { unique: true }),
    // MongoDB efface lui-même les sessions expirées.
    db.sessions.createIndex({ expires_at: 1 }, { expireAfterSeconds: 0 }),
    db.bookings.createIndex({ token: 1 }, { unique: true }),
    db.bookings.createIndex({ status: 1, start_min: 1 }),
    db.themes.createIndex({ is_default: 1 }, { unique: true, partialFilterExpression: { is_default: true } }),
    db.locks.bulkWrite((['bookings', 'themes'] as const).map((_id) => (
      { updateOne: { filter: { _id }, update: { $setOnInsert: { uses: 0 } }, upsert: true } }
    ))),
    // Horaires de départ : mardi à samedi, 8 h – 19 h (0 = dimanche).
    db.hours.bulkWrite(Array.from({ length: 7 }, (_, day) => ({
      updateOne: {
        filter: { _id: day }, upsert: true,
        update: { $setOnInsert: { is_open: day >= 2, open_min: 480, close_min: 1140 } },
      },
    }))),
  ])
  if (!(await db.themes.findOne())) {
    const last = await nextId(db, 'themes', PRESETS.length)
    await db.themes.insertMany(PRESETS.map((p, i) => ({
      _id: last - PRESETS.length + 1 + i, name: p.name, occasion: p.occasion, look: p.look,
      is_default: p.occasion === null, logo: null, banner: null, start_date: null, end_date: null,
    })))
  }
}

/** Réserve un numéro (ou plusieurs) et renvoie le dernier : les adresses du site gardent des numéros courts. */
export async function nextId(db: Db, kind: string, count = 1): Promise<number> {
  const counter = await db.counters.findOneAndUpdate(
    { _id: kind }, { $inc: { last: count } }, { upsert: true, returnDocument: 'after' },
  )
  return counter!.last
}

/**
 * Vérifie puis écrit sans être doublé : deux transactions sur le même verrou passent l'une après l'autre.
 * MongoDB peut relancer fn en cas de conflit ; chaque requête dans fn doit recevoir `session`.
 */
export const transaction = <T>(db: Db, lock: Lock, fn: (session: ClientSession) => Promise<T>): Promise<T> =>
  db.client.withSession((session) => session.withTransaction(async () => {
    await db.locks.updateOne({ _id: lock }, { $inc: { uses: 1 } }, { session })
    return fn(session)
  }))
