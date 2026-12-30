import type { Db } from '../db/database.ts'

/** Horaires d'ouverture de la semaine, du dimanche (0) au samedi (6). */
export async function readHours(db: Db) {
  const rows = await db.hours.find().sort({ _id: 1 }).toArray()
  return rows.map((h) => ({ weekday: h._id, isOpen: h.is_open, openMin: h.open_min, closeMin: h.close_min }))
}

/** Jours de fermeture exceptionnelle (congés, fêtes…). */
export async function readClosures(db: Db) {
  const rows = await db.closures.find().sort({ start_date: 1, _id: 1 }).toArray()
  return rows.map((c) => ({ id: c._id, startDate: c.start_date, endDate: c.end_date, reason: c.reason }))
}
