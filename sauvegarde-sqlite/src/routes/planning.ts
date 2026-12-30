import { Router } from 'express'
import { transaction } from '../db/database.ts'
import { readClosures, readHours } from '../domain/planning.ts'
import * as v from '../lib/validation.ts'
import type { Context } from './context.ts'

/** Admin : horaires d'ouverture et jours de fermeture. */
export function planningRoutes({ db }: Context) {
  const router = Router()

  router.get('/planning', (_req, res) => {
    res.json({ hours: readHours(db), closures: readClosures(db) })
  })
  router.put('/hours', (req, res) => {
    const hours = v.hoursBody.parse(req.body)
    const update = db.prepare('UPDATE opening_hours SET is_open = ?, open_min = ?, close_min = ? WHERE weekday = ?')
    transaction(db, () => hours.forEach((h) => update.run(h.isOpen ? 1 : 0, h.openMin, h.closeMin, h.weekday)))
    res.json({ ok: true })
  })
  router.post('/closures', (req, res) => {
    const c = v.closureBody.parse(req.body)
    db.prepare('INSERT INTO closures (start_date, end_date, reason) VALUES (?, ?, ?)').run(c.startDate, c.endDate, c.reason)
    res.status(201).json({ ok: true })
  })
  router.delete('/closures/:id', (req, res) => {
    db.prepare('DELETE FROM closures WHERE id = ?').run(v.id.parse(req.params.id))
    res.json({ ok: true })
  })

  return router
}
