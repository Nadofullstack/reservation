import { Router } from 'express'
import * as booking from '../domain/bookings.ts'
import * as catalog from '../domain/catalog.ts'
import { readHours } from '../domain/planning.ts'
import { getSettings } from '../domain/settings.ts'
import * as themes from '../domain/themes.ts'
import * as v from '../lib/validation.ts'
import type { Context } from './context.ts'

/** Routes du site public : infos du salon, coiffures, créneaux, demandes des clientes. */
export function publicRoutes({ db, limit }: Context) {
  const router = Router()

  router.get('/salon', (_req, res) => {
    const s = getSettings(db)
    res.json({
      name: s.salonName, phone: s.phone, address: s.address, countryCode: s.countryCode, timeZone: s.timeZone,
      confirmHours: s.confirmHours, cancelHours: s.cancelHours, hours: readHours(db),
      theme: themes.activeTheme(db),
    })
  })
  router.get('/services', (_req, res) => { res.json(catalog.listServices(db, true)) })
  router.get('/services/:id', (req, res) => { res.json(catalog.getService(db, v.id.parse(req.params.id), true)) })
  router.get('/availability', (req, res) => {
    const q = v.availabilityQuery.parse(req.query)
    res.json(booking.availability(db, q.from, 14))
  })

  const bookingLimit = limit(60, 20, 'Trop de demandes envoyées. Réessayez plus tard ou appelez le salon.')
  router.post('/bookings', bookingLimit, (req, res) => {
    const created = booking.createBooking(db, v.bookingBody.parse(req.body), { admin: false })
    res.status(201).json(booking.publicView(db, created))
  })
  router.get('/bookings/:token', (req, res) => {
    booking.expirePending(db)
    res.json(booking.publicView(db, booking.byToken(db, req.params.token)))
  })
  router.post('/bookings/:token/cancel', (req, res) => {
    res.json(booking.publicView(db, booking.cancelByClient(db, req.params.token)))
  })

  return router
}
