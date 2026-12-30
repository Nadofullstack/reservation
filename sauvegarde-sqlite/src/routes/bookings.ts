import { Router } from 'express'
import { z } from 'zod'
import * as booking from '../domain/bookings.ts'
import { readClosures, readHours } from '../domain/planning.ts'
import { getSettings } from '../domain/settings.ts'
import { DAY, formatMin, nowMin } from '../lib/time.ts'
import * as v from '../lib/validation.ts'
import type { Context } from './context.ts'

/** Admin : demandes, rendez-vous, rappels et calendrier. */
export function bookingRoutes({ db }: Context) {
  const router = Router()

  router.get('/bookings', (req, res) => {
    const scope = z.enum(['pending', 'upcoming', 'past']).parse(req.query.scope)
    res.json(booking.listBookings(db, scope).map((b) => booking.adminView(db, b)))
  })
  router.post('/bookings', (req, res) => {
    const body = v.bookingBody.parse(req.body)
    res.status(201).json(booking.adminView(db, booking.createBooking(db, body, { admin: true, force: body.force })))
  })
  router.post('/bookings/:id/status', (req, res) => {
    const { status, reason } = v.statusBody.parse(req.body)
    res.json(booking.adminView(db, booking.changeStatus(db, v.id.parse(req.params.id), status, reason)))
  })
  router.post('/bookings/:id/reschedule', (req, res) => {
    const { start, force } = v.rescheduleBody.parse(req.body)
    res.json(booking.adminView(db, booking.reschedule(db, v.id.parse(req.params.id), start, force)))
  })
  router.post('/bookings/:id/reminded', (req, res) => {
    booking.setReminded(db, v.id.parse(req.params.id), v.remindedBody.parse(req.body).reminded)
    res.json({ ok: true })
  })

  router.get('/todo', (_req, res) => {
    const view = (rows: ReturnType<typeof booking.reminders>) => rows.map((b) => booking.adminView(db, b))
    res.json({ pending: view(booking.listBookings(db, 'pending')), reminders: view(booking.reminders(db)) })
  })
  router.get('/calendar', (req, res) => {
    const { from, days } = v.calendarQuery.parse(req.query)
    res.json({
      now: formatMin(nowMin(getSettings(db).timeZone)),
      hours: readHours(db),
      closures: readClosures(db),
      bookings: booking.calendar(db, from, from + days * DAY).map((b) => booking.adminView(db, b)),
    })
  })

  return router
}
