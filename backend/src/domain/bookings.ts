import type { Filter } from 'mongodb'
import { getService } from './catalog.ts'
import { type BookingDoc, type Db, nextId, type Status, transaction } from '../db/database.ts'
import { HttpError } from '../lib/errors.ts'
import { newToken } from '../lib/security.ts'
import { readClosures, readHours } from './planning.ts'
import { getSettings, type Settings } from './settings.ts'
import { DAY, formatDate, formatMin, nowMin, weekday } from '../lib/time.ts'

const SLOT_STEP = 30
const MAX_PENDING_PER_PHONE = 3

export type BookingInput = {
  serviceId: number; optionIds: number[]; start: number; name: string; phone: string; message: string
}
const stale = () =>
  new HttpError(409, 'Ce rendez-vous a changé entre-temps. La liste a été mise à jour.', 'STALE')

async function readPlanning(db: Db) {
  const [hours, closures] = await Promise.all([readHours(db), readClosures(db)])
  return { hours, closures }
}
type Planning = Awaited<ReturnType<typeof readPlanning>>

/** Heures d'ouverture du jour (minutes absolues), ou null si le salon est fermé. */
function openingOf({ hours, closures }: Planning, day: number): { open: number; close: number } | null {
  const date = formatDate(day)
  if (closures.some((c) => c.startDate <= date && date <= c.endDate)) return null
  const h = hours[weekday(day)]
  return h.isOpen ? { open: day + h.openMin, close: day + h.closeMin } : null
}

/** Toutes les heures d'ouverture sont proposées : c'est l'admin qui accepte ou refuse chaque demande. */
function slotsOf(planning: Planning, day: number, s: Settings, now: number): number[] {
  const hours = openingOf(planning, day)
  const today = now - (now % DAY)
  if (!hours || day > today + s.windowDays * DAY) return []
  const slots: number[] = []
  for (let t = hours.open; t < hours.close; t += SLOT_STEP) {
    if (t >= now + s.leadHours * 60) slots.push(t)
  }
  return slots
}

/** L'admin est prévenue d'un horaire inhabituel, mais peut passer outre (force). */
async function checkAdminTime(db: Db, start: number) {
  const hours = openingOf(await readPlanning(db), start - (start % DAY))
  if (!hours || start < hours.open || start >= hours.close) {
    throw new HttpError(409, "Ce rendez-vous sort des horaires d'ouverture du salon", 'CLOSED')
  }
}

async function choice(db: Db, serviceId: number, optionIds: number[], onlyActive: boolean) {
  const service = await getService(db, serviceId, onlyActive)
  const options = service.options.filter((o) => optionIds.includes(o.id))
  if (options.length !== new Set(optionIds).size) {
    throw new HttpError(409, 'Les options de cette coiffure ont changé. Rechargez la page.', 'OPTIONS_CHANGED')
  }
  return { service, options }
}

/** Une demande restée sans réponse à l'heure limite expire. */
export async function expirePending(db: Db) {
  const s = await getSettings(db)
  await db.bookings.updateMany(
    { status: 'pending', start_min: { $lte: nowMin(s.timeZone) + s.confirmHours * 60 } }, { $set: { status: 'expired' } },
  )
}

export async function availability(db: Db, from: number, days: number) {
  const [s, planning] = await Promise.all([getSettings(db), readPlanning(db)])
  const now = nowMin(s.timeZone)
  return Array.from({ length: days }, (_, i) => {
    const day = from + i * DAY
    return { date: formatDate(day), slots: slotsOf(planning, day, s, now).map((t) => formatMin(t).slice(11)) }
  })
}

export function normalizePhone(raw: string, countryCode: string): string {
  const compact = raw.replace(/[\s().-]/g, '').replace(/^00/, '+')
  const phone = compact.startsWith('+') ? compact : `+${countryCode}${compact}`
  if (!/^\+[1-9]\d{8,14}$/.test(phone)) throw new HttpError(400, 'Numéro de téléphone invalide')
  return phone
}

export async function createBooking(
  db: Db, input: BookingInput, by: { admin: false } | { admin: true; force: boolean },
): Promise<BookingDoc> {
  await expirePending(db)
  const s = await getSettings(db)
  const phone = normalizePhone(input.phone, s.countryCode)
  const { service, options } = await choice(db, input.serviceId, input.optionIds, !by.admin)
  if (by.admin && !by.force) await checkAdminTime(db, input.start)
  const planning = by.admin ? null : await readPlanning(db)
  const booking: BookingDoc = {
    _id: await nextId(db, 'bookings'), token: newToken(), service_id: service.id, service_name: service.name,
    options: options.map((o) => o.name), name: input.name, phone, message: input.message, start_min: input.start,
    status: by.admin ? 'confirmed' : 'pending', reason: '', created_at: new Date().toISOString(), reminded: false,
  }
  // Compter et ajouter se font dans la même transaction, pour que la limite par téléphone tienne.
  await transaction(db, 'bookings', async (session) => {
    if (planning) {
      if (await db.bookings.countDocuments({ phone, status: 'pending' }, { session }) >= MAX_PENDING_PER_PHONE) {
        throw new HttpError(429, 'Vous avez déjà plusieurs demandes en attente. Contactez le salon.')
      }
      const day = input.start - (input.start % DAY)
      if (!slotsOf(planning, day, s, nowMin(s.timeZone)).includes(input.start)) {
        throw new HttpError(409, "Cette heure n'est plus proposée. Choisissez-en une autre.", 'SLOT_TAKEN')
      }
    }
    await db.bookings.insertOne(booking, { session })
  })
  return booking
}

async function findBooking(db: Db, filter: Filter<BookingDoc>): Promise<BookingDoc> {
  const row = await db.bookings.findOne(filter)
  if (!row) throw new HttpError(404, 'Rendez-vous introuvable')
  return row
}
export const byToken = (db: Db, token: string) => findBooking(db, { token })

/** Modifie le rendez-vous seulement s'il n'a pas changé depuis sa lecture ; sinon null. */
const change = (db: Db, b: BookingDoc, values: Partial<BookingDoc>) => db.bookings.findOneAndUpdate(
  { _id: b._id, status: b.status, start_min: b.start_min }, { $set: values }, { returnDocument: 'after' },
)

const canCancel = (b: BookingDoc, s: Settings) => b.status === 'pending' ||
  (b.status === 'confirmed' && nowMin(s.timeZone) <= b.start_min - s.cancelHours * 60)

export async function cancelByClient(db: Db, token: string): Promise<BookingDoc> {
  await expirePending(db)
  const b = await byToken(db, token)
  const cancelled = canCancel(b, await getSettings(db)) &&
    await change(db, b, { status: 'cancelled', reason: 'Annulé par la cliente' })
  if (!cancelled) throw new HttpError(409, "Ce rendez-vous ne peut plus être annulé en ligne. Contactez le salon.")
  return cancelled
}

const TRANSITIONS: Partial<Record<Status, Status[]>> = {
  pending: ['confirmed', 'refused'],
  confirmed: ['cancelled', 'done', 'no_show'],
}

export async function changeStatus(db: Db, id: number, status: Status, reason: string): Promise<BookingDoc> {
  await expirePending(db)
  const b = await findBooking(db, { _id: id })
  if (!TRANSITIONS[b.status]?.includes(status)) throw stale()
  if ((status === 'done' || status === 'no_show') && b.start_min > nowMin((await getSettings(db)).timeZone)) {
    throw new HttpError(409, "Ce rendez-vous n'a pas encore commencé")
  }
  const changed = await change(db, b, { status, reason })
  if (!changed) throw stale()
  return changed
}

/** Change la date. L'admin ayant choisi l'heure, le rendez-vous est confirmé. */
export async function reschedule(db: Db, id: number, start: number, force: boolean): Promise<BookingDoc> {
  await expirePending(db)
  const b = await findBooking(db, { _id: id })
  if (b.status !== 'pending' && b.status !== 'confirmed') throw stale()
  if (start <= nowMin((await getSettings(db)).timeZone)) throw new HttpError(400, 'Choisissez une date et une heure à venir')
  if (!force) await checkAdminTime(db, start)
  const moved = await change(db, b, { start_min: start, status: 'confirmed', reminded: false })
  if (!moved) throw stale()
  return moved
}

/** Rendez-vous confirmés à venir aujourd'hui et demain : les clientes à qui envoyer un rappel. */
export async function reminders(db: Db): Promise<BookingDoc[]> {
  const now = nowMin((await getSettings(db)).timeZone)
  const afterTomorrow = now - (now % DAY) + 2 * DAY
  return db.bookings.find({ status: 'confirmed', start_min: { $gt: now, $lt: afterTomorrow } })
    .sort({ start_min: 1, _id: 1 }).toArray()
}

export async function setReminded(db: Db, id: number, reminded: boolean) {
  const { matchedCount } = await db.bookings.updateOne({ _id: id, status: 'confirmed' }, { $set: { reminded } })
  if (!matchedCount) throw stale()
}

/** Rendez-vous qui commencent entre deux instants ; les annulés n'y figurent pas. */
export async function calendar(db: Db, from: number, to: number): Promise<BookingDoc[]> {
  await expirePending(db)
  return db.bookings.find({
    status: { $in: ['pending', 'confirmed', 'done', 'no_show'] }, start_min: { $gte: from, $lt: to },
  }).sort({ start_min: 1, _id: 1 }).toArray()
}

export async function listBookings(db: Db, scope: 'pending' | 'upcoming' | 'past'): Promise<BookingDoc[]> {
  await expirePending(db)
  if (scope === 'past') {
    return db.bookings.find({ status: { $nin: ['pending', 'confirmed'] } })
      .sort({ start_min: -1, _id: 1 }).limit(200).toArray()
  }
  // Un rendez-vous confirmé reste « à venir » tant que l'admin ne l'a pas clôturé.
  return db.bookings.find({ status: scope === 'pending' ? 'pending' : 'confirmed' })
    .sort({ start_min: 1, _id: 1 }).toArray()
}

export function publicView(b: BookingDoc, s: Settings) {
  return {
    token: b.token, serviceName: b.service_name, options: b.options,
    name: b.name, start: formatMin(b.start_min),
    status: b.status, reason: b.reason,
    canCancel: canCancel(b, s),
    answerBefore: formatMin(b.start_min - s.confirmHours * 60),
  }
}

export function adminView(b: BookingDoc, s: Settings) {
  return {
    ...publicView(b, s), id: b._id, phone: b.phone, message: b.message, reminded: b.reminded,
    started: b.start_min <= nowMin(s.timeZone),
  }
}
