import { Router } from 'express'
import { nextId } from '../db/database.ts'
import { readClosures, readHours } from '../domain/planning.ts'
import * as v from '../lib/validation.ts'
import type { Context } from './context.ts'

/** Admin : horaires d'ouverture et jours de fermeture. */
export function planningRoutes({ db }: Context) {
  const router = Router()

  router.get('/planning', async (_req, res) => {
    const [hours, closures] = await Promise.all([readHours(db), readClosures(db)])
    res.json({ hours, closures })
  })
  router.put('/hours', async (req, res) => {
    const hours = v.hoursBody.parse(req.body)
    await db.hours.bulkWrite(hours.map((h) => ({
      updateOne: { filter: { _id: h.weekday }, update: { $set: { is_open: h.isOpen, open_min: h.openMin, close_min: h.closeMin } } },
    })))
    res.json({ ok: true })
  })
  router.post('/closures', async (req, res) => {
    const c = v.closureBody.parse(req.body)
    await db.closures.insertOne({
      _id: await nextId(db, 'closures'), start_date: c.startDate, end_date: c.endDate, reason: c.reason,
    })
    res.status(201).json({ ok: true })
  })
  router.delete('/closures/:id', async (req, res) => {
    await db.closures.deleteOne({ _id: v.id.parse(req.params.id) })
    res.json({ ok: true })
  })

  return router
}
