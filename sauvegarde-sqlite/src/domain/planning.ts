import type { DatabaseSync } from 'node:sqlite'

/** Horaires d'ouverture de la semaine, du dimanche (0) au samedi (6). */
export const readHours = (db: DatabaseSync) => db.prepare(
  'SELECT weekday, is_open, open_min AS openMin, close_min AS closeMin FROM opening_hours ORDER BY weekday',
).all().map(({ is_open, ...h }) => ({ ...h, isOpen: is_open === 1 }))

/** Jours de fermeture exceptionnelle (congés, fêtes…). */
export const readClosures = (db: DatabaseSync) => db.prepare(
  'SELECT id, start_date AS startDate, end_date AS endDate, reason FROM closures ORDER BY start_date',
).all()
