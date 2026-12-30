import type { DatabaseSync } from 'node:sqlite'
import { getService } from './catalog.ts'
import { transaction } from '../db/database.ts'
import { HttpError } from '../lib/errors.ts'
import { newToken } from '../lib/security.ts'
import { getSettings, type Settings } from './settings.ts'
import { DAY, formatDate, formatMin, nowMin, weekday } from '../lib/time.ts'

const SLOT_STEP = 30
const MAX_PENDING_PER_PHONE = 3

export type Status = 'pending' | 'confirmed' | 'refused' | 'cancelled' | 'expired' | 'done' | 'no_show'
type Row = {
  id: number; token: string; service_name: string; options: string
  name: string; phone: string; message: string; start_min: number
  status: Status; reason: string; created_at: string; reminded: number
}
export type BookingInput = {
  serviceId: number; optionIds: number[]; start: number; name: string; phone: string; message: string
}

/** Heures d'ouverture du jour (minutes absolues), ou null si le salon est fermé. */
function openingOf(db: DatabaseSync, day: number): { open: number; close: number } | null {
  const date = formatDate(day)
  if (db.prepare('SELECT 1 FROM closures WHERE ? BETWEEN start_date AND end_date').get(date)) return null
  const h = db.prepare('SELECT * FROM opening_hours WHERE weekday = ?').get(weekday(day)) as
    { is_open: number; open_min: number; close_min: number }
  return h.is_open ? { open: day + h.open_min, close: day + h.close_min } : null
}

/** Toutes les heures d'ouverture sont proposées : c'est l'admin qui accepte ou refuse chaque demande. */
function slotsOf(db: DatabaseSync, day: number, s: Settings, now: number): number[] {
  const hours = openingOf(db, day)
  const today = now - (now % DAY)
  if (!hours || day > today + s.windowDays * DAY) return []
  const slots: number[] = []
  for (let t = hours.open; t < hours.close; t += SLOT_STEP) {
    if (t >= now + s.leadHours * 60) slots.push(t)
  }
  return slots
}

/** L'admin est prévenue d'un horaire inhabituel, mais peut passer outre (force). */
function checkAdminTime(db: DatabaseSync, start: number) {
  const hours = openingOf(db, start - (start % DAY))
  if (!hours || start < hours.open || start >= hours.close) {
    throw new HttpError(409, "Ce rendez-vous sort des horaires d'ouverture du salon", 'CLOSED')
  }
}

function choice(db: DatabaseSync, serviceId: number, optionIds: number[], onlyActive: boolean) {
  const service = getService(db, serviceId, onlyActive)
  const options = service.options.filter((o) => optionIds.includes(o.id))
  if (options.length !== new Set(optionIds).size) {
    throw new HttpError(409, 'Les options de cette coiffure ont changé. Rechargez la page.', 'OPTIONS_CHANGED')
  }
  return { service, options }
}

/** Une demande restée sans réponse à l'heure limite expire. */
export function expirePending(db: DatabaseSync) {
  const s = getSettings(db)
  db.prepare(`UPDATE bookings SET status = 'expired' WHERE status = 'pending' AND start_min <= ?`)
    .run(nowMin(s.timeZone) + s.confirmHours * 60)
}

export function availability(db: DatabaseSync, from: number, days: number) {
  const s = getSettings(db)
  const now = nowMin(s.timeZone)
  return Array.from({ length: days }, (_, i) => {
    const day = from + i * DAY
    return { date: formatDate(day), slots: slotsOf(db, day, s, now).map((t) => formatMin(t).slice(11)) }
  })
}

export function normalizePhone(raw: string, countryCode: string): string {
  const compact = raw.replace(/[\s().-]/g, '').replace(/^00/, '+')
  const phone = compact.startsWith('+') ? compact : `+${countryCode}${compact}`
  if (!/^\+[1-9]\d{8,14}$/.test(phone)) throw new HttpError(400, 'Numéro de téléphone invalide')
  return phone
}

/** Vérification et insertion se font dans la même transaction, pour que la limite par téléphone tienne. */
export function createBooking(
  db: DatabaseSync, input: BookingInput, by: { admin: false } | { admin: true; force: boolean },
): Row {
  expirePending(db)
  return transaction(db, () => {
    const s = getSettings(db)
    const now = nowMin(s.timeZone)
    const phone = normalizePhone(input.phone, s.countryCode)
    const { service, options } = choice(db, input.serviceId, input.optionIds, !by.admin)
    if (by.admin) {
      if (!by.force) checkAdminTime(db, input.start)
    } else {
      const { n } = db.prepare(
        `SELECT count(*) AS n FROM bookings WHERE phone = ? AND status = 'pending'`,
      ).get(phone) as { n: number }
      if (n >= MAX_PENDING_PER_PHONE) {
        throw new HttpError(429, 'Vous avez déjà plusieurs demandes en attente. Contactez le salon.')
      }
      const day = input.start - (input.start % DAY)
      if (!slotsOf(db, day, s, now).includes(input.start)) {
        throw new HttpError(409, "Cette heure n'est plus proposée. Choisissez-en une autre.", 'SLOT_TAKEN')
      }
    }
    const token = newToken()
    db.prepare(
      `INSERT INTO bookings (token, service_id, service_name, options, price, name, phone, message,
                             start_min, end_min, status, created_at)
       VALUES (?, ?, ?, ?, 0, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      token, service.id, service.name, JSON.stringify(options.map((o) => o.name)), input.name, phone,
      input.message, input.start, input.start, by.admin ? 'confirmed' : 'pending', new Date().toISOString(),
    )
    return byToken(db, token)
  })
}

export function byToken(db: DatabaseSync, token: string): Row {
  const row = db.prepare('SELECT * FROM bookings WHERE token = ?').get(token)
  if (!row) throw new HttpError(404, 'Rendez-vous introuvable')
  return row as Row
}

const cancelDeadline = (b: Row, s: Settings) => b.start_min - s.cancelHours * 60

export function cancelByClient(db: DatabaseSync, token: string): Row {
  expirePending(db)
  const s = getSettings(db)
  const b = byToken(db, token)
  const allowed = b.status === 'pending' ||
    (b.status === 'confirmed' && nowMin(s.timeZone) <= cancelDeadline(b, s))
  if (!allowed) throw new HttpError(409, "Ce rendez-vous ne peut plus être annulé en ligne. Contactez le salon.")
  db.prepare(`UPDATE bookings SET status = 'cancelled', reason = 'Annulé par la cliente' WHERE id = ?`).run(b.id)
  return byToken(db, token)
}

const TRANSITIONS: Partial<Record<Status, Status[]>> = {
  pending: ['confirmed', 'refused'],
  confirmed: ['cancelled', 'done', 'no_show'],
}

export function changeStatus(db: DatabaseSync, id: number, status: Status, reason: string): Row {
  expirePending(db)
  const b = db.prepare('SELECT * FROM bookings WHERE id = ?').get(id) as Row | undefined
  if (!b) throw new HttpError(404, 'Rendez-vous introuvable')
  if (!TRANSITIONS[b.status]?.includes(status)) {
    throw new HttpError(409, 'Ce rendez-vous a changé entre-temps. La liste a été mise à jour.', 'STALE')
  }
  if ((status === 'done' || status === 'no_show') && b.start_min > nowMin(getSettings(db).timeZone)) {
    throw new HttpError(409, "Ce rendez-vous n'a pas encore commencé")
  }
  db.prepare('UPDATE bookings SET status = ?, reason = ? WHERE id = ?').run(status, reason, id)
  return byToken(db, b.token)
}

/** Change la date. L'admin ayant choisi l'heure, le rendez-vous est confirmé. */
export function reschedule(db: DatabaseSync, id: number, start: number, force: boolean): Row {
  expirePending(db)
  return transaction(db, () => {
    const s = getSettings(db)
    const b = db.prepare('SELECT * FROM bookings WHERE id = ?').get(id) as Row | undefined
    if (!b) throw new HttpError(404, 'Rendez-vous introuvable')
    if (b.status !== 'pending' && b.status !== 'confirmed') {
      throw new HttpError(409, 'Ce rendez-vous a changé entre-temps. La liste a été mise à jour.', 'STALE')
    }
    if (start <= nowMin(s.timeZone)) throw new HttpError(400, 'Choisissez une date et une heure à venir')
    if (!force) checkAdminTime(db, start)
    db.prepare(`UPDATE bookings SET start_min = ?, end_min = ?, status = 'confirmed', reminded = 0 WHERE id = ?`).run(start, start, id)
    return byToken(db, b.token)
  })
}

/** Rendez-vous confirmés à venir aujourd'hui et demain : les clientes à qui envoyer un rappel. */
export function reminders(db: DatabaseSync): Row[] {
  const now = nowMin(getSettings(db).timeZone)
  const afterTomorrow = now - (now % DAY) + 2 * DAY
  return db.prepare(
    `SELECT * FROM bookings WHERE status = 'confirmed' AND start_min > ? AND start_min < ? ORDER BY start_min, id`,
  ).all(now, afterTomorrow) as Row[]
}

export function setReminded(db: DatabaseSync, id: number, reminded: boolean) {
  const { changes } = db.prepare(`UPDATE bookings SET reminded = ? WHERE id = ? AND status = 'confirmed'`)
    .run(reminded ? 1 : 0, id)
  if (!changes) throw new HttpError(409, 'Ce rendez-vous a changé entre-temps. La liste a été mise à jour.', 'STALE')
}

/** Rendez-vous qui commencent entre deux instants ; les annulés n'y figurent pas. */
export function calendar(db: DatabaseSync, from: number, to: number): Row[] {
  expirePending(db)
  return db.prepare(
    `SELECT * FROM bookings WHERE status IN ('pending', 'confirmed', 'done', 'no_show')
     AND start_min >= ? AND start_min < ? ORDER BY start_min, id`,
  ).all(from, to) as Row[]
}

export function listBookings(db: DatabaseSync, scope: 'pending' | 'upcoming' | 'past'): Row[] {
  expirePending(db)
  // Un rendez-vous confirmé reste « à venir » tant que l'admin ne l'a pas clôturé.
  const where = {
    pending: `status = 'pending' ORDER BY start_min`,
    upcoming: `status = 'confirmed' ORDER BY start_min`,
    past: `status NOT IN ('pending', 'confirmed') ORDER BY start_min DESC LIMIT 200`,
  }[scope]
  return db.prepare(`SELECT * FROM bookings WHERE ${where}`).all() as Row[]
}

export function publicView(db: DatabaseSync, b: Row) {
  const s = getSettings(db)
  return {
    token: b.token, serviceName: b.service_name, options: JSON.parse(b.options) as string[],
    name: b.name, start: formatMin(b.start_min),
    status: b.status, reason: b.reason,
    canCancel: b.status === 'pending' ||
      (b.status === 'confirmed' && nowMin(s.timeZone) <= cancelDeadline(b, s)),
    answerBefore: formatMin(b.start_min - s.confirmHours * 60),
  }
}

export function adminView(db: DatabaseSync, b: Row) {
  return {
    ...publicView(db, b), id: b.id, phone: b.phone, message: b.message, reminded: b.reminded === 1,
    started: b.start_min <= nowMin(getSettings(db).timeZone),
  }
}
