import { Router } from 'express'
import { nextId } from '../db/database.ts'
import * as catalog from '../domain/catalog.ts'
import { HttpError } from '../lib/errors.ts'
import * as v from '../lib/validation.ts'
import type { Context } from './context.ts'

/** Admin : coiffures, avec leurs photos et vidéos. */
export function serviceRoutes({ db, uploads }: Context) {
  const router = Router()

  router.get('/services', async (_req, res) => { res.json(await catalog.listServices(db, false)) })
  router.post('/services', async (req, res) => {
    res.status(201).json(await catalog.saveService(db, null, v.serviceBody.parse(req.body)))
  })
  router.put('/services/:id', async (req, res) => {
    res.json(await catalog.saveService(db, v.id.parse(req.params.id), v.serviceBody.parse(req.body)))
  })
  router.delete('/services/:id', async (req, res) => {
    const serviceId = v.id.parse(req.params.id)
    const removed = await db.services.findOneAndDelete({ _id: serviceId })
    await db.bookings.updateMany({ service_id: serviceId }, { $set: { service_id: null } })
    await Promise.all((removed?.media ?? []).map((f) => uploads.remove(f.filename)))
    res.json({ ok: true })
  })

  router.post('/services/:id/media', uploads.receive, async (req, res) => {
    const file = await uploads.store(req.file)
    try {
      const service = await catalog.getService(db, v.id.parse(req.params.id), false)
      const media = { id: await nextId(db, 'media'), kind: file.kind, filename: file.filename }
      // Refusé si une vingtième photo ou vidéo existe déjà.
      const { matchedCount } = await db.services.updateOne(
        { _id: service.id, 'media.19': { $exists: false } }, { $push: { media } },
      )
      if (!matchedCount) throw new HttpError(400, '20 photos et vidéos maximum par coiffure')
      res.status(201).json(await catalog.getService(db, service.id, false))
    } catch (error) {
      await uploads.remove(file.filename)
      throw error
    }
  })
  router.delete('/media/:id', async (req, res) => {
    const id = v.id.parse(req.params.id)
    const before = await db.services.findOneAndUpdate(
      { 'media.id': id }, { $pull: { media: { id } } }, { returnDocument: 'before' },
    )
    const file = before?.media.find((m) => m.id === id)
    if (file) await uploads.remove(file.filename)
    res.json({ ok: true })
  })

  return router
}
