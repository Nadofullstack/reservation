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

  router.get('/salon', async (_req, res) => {
    const [s, hours, theme] = await Promise.all([getSettings(db), readHours(db), themes.activeTheme(db)])
    res.json({
      name: s.salonName, phone: s.phone, address: s.address, countryCode: s.countryCode, timeZone: s.timeZone,
      confirmHours: s.confirmHours, cancelHours: s.cancelHours, hours, theme,
    })
  })
  router.get('/services', async (_req, res) => { res.json(await catalog.listServices(db, true)) })
  router.get('/services/:id', async (req, res) => { res.json(await catalog.getService(db, v.id.parse(req.params.id), true)) })
  router.get('/availability', async (req, res) => {
    const q = v.availabilityQuery.parse(req.query)
    res.json(await booking.availability(db, q.from, 14))
  })

  const bookingLimit = limit(60, 20, 'Trop de demandes envoyées. Réessayez plus tard ou appelez le salon.')
  router.post('/bookings', bookingLimit, async (req, res) => {
    const created = await booking.createBooking(db, v.bookingBody.parse(req.body), { admin: false })
    res.status(201).json(booking.publicView(created, await getSettings(db)))
  })
  router.get('/bookings/:token', async (req, res) => {
    await booking.expirePending(db)
    res.json(booking.publicView(await booking.byToken(db, req.params.token), await getSettings(db)))
  })
  router.post('/bookings/:token/cancel', async (req, res) => {
    res.json(booking.publicView(await booking.cancelByClient(db, req.params.token), await getSettings(db)))
  })

  return router
}
