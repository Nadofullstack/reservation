import { Router } from 'express'
import { z } from 'zod'
import type { BookingDoc } from '../db/database.ts'
import * as booking from '../domain/bookings.ts'
import { readClosures, readHours } from '../domain/planning.ts'
import { getSettings } from '../domain/settings.ts'
import { DAY, formatMin, nowMin } from '../lib/time.ts'
import * as v from '../lib/validation.ts'
import type { Context } from './context.ts'

/** Admin : demandes, rendez-vous, rappels et calendrier. */
export function bookingRoutes({ db }: Context) {
  const router = Router()
  const view = async (b: BookingDoc) => booking.adminView(b, await getSettings(db))
  const views = async (rows: BookingDoc[]) => {
    const settings = await getSettings(db)
    return rows.map((b) => booking.adminView(b, settings))
  }

  router.get('/bookings', async (req, res) => {
    const scope = z.enum(['pending', 'upcoming', 'past']).parse(req.query.scope)
    res.json(await views(await booking.listBookings(db, scope)))
  })
  router.post('/bookings', async (req, res) => {
    const body = v.bookingBody.parse(req.body)
    res.status(201).json(await view(await booking.createBooking(db, body, { admin: true, force: body.force })))
  })
  router.post('/bookings/:id/status', async (req, res) => {
    const { status, reason } = v.statusBody.parse(req.body)
    res.json(await view(await booking.changeStatus(db, v.id.parse(req.params.id), status, reason)))
  })
  router.post('/bookings/:id/reschedule', async (req, res) => {
    const { start, force } = v.rescheduleBody.parse(req.body)
    res.json(await view(await booking.reschedule(db, v.id.parse(req.params.id), start, force)))
  })
  router.post('/bookings/:id/reminded', async (req, res) => {
    await booking.setReminded(db, v.id.parse(req.params.id), v.remindedBody.parse(req.body).reminded)
    res.json({ ok: true })
  })

  router.get('/todo', async (_req, res) => {
    res.json({ pending: await views(await booking.listBookings(db, 'pending')), reminders: await views(await booking.reminders(db)) })
  })
  router.get('/calendar', async (req, res) => {
    const { from, days } = v.calendarQuery.parse(req.query)
    res.json({
      now: formatMin(nowMin((await getSettings(db)).timeZone)),
      hours: await readHours(db),
      closures: await readClosures(db),
      bookings: await views(await booking.calendar(db, from, from + days * DAY)),
    })
  })

  return router
}
