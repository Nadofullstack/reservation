import { Router } from 'express'
import * as catalog from '../domain/catalog.ts'
import { HttpError } from '../lib/errors.ts'
import * as v from '../lib/validation.ts'
import type { Context } from './context.ts'

/** Admin : coiffures, avec leurs photos et vidéos. */
export function serviceRoutes({ db, uploads }: Context) {
  const router = Router()

  router.get('/services', (_req, res) => { res.json(catalog.listServices(db, false)) })
  router.post('/services', (req, res) => {
    res.status(201).json(catalog.saveService(db, null, v.serviceBody.parse(req.body)))
  })
  router.put('/services/:id', (req, res) => {
    res.json(catalog.saveService(db, v.id.parse(req.params.id), v.serviceBody.parse(req.body)))
  })
  router.delete('/services/:id', async (req, res) => {
    const serviceId = v.id.parse(req.params.id)
    const files = db.prepare('SELECT filename FROM media WHERE service_id = ?').all(serviceId)
    db.prepare('DELETE FROM services WHERE id = ?').run(serviceId)
    await Promise.all(files.map((f) => uploads.remove(String(f.filename))))
    res.json({ ok: true })
  })

  router.post('/services/:id/media', uploads.receive, async (req, res) => {
    const file = await uploads.store(req.file)
    try {
      const service = catalog.getService(db, v.id.parse(req.params.id), false)
      if (service.media.length >= 20) throw new HttpError(400, '20 photos et vidéos maximum par coiffure')
      db.prepare('INSERT INTO media (service_id, kind, filename) VALUES (?, ?, ?)')
        .run(service.id, file.kind, file.filename)
      res.status(201).json(catalog.getService(db, service.id, false))
    } catch (error) {
      await uploads.remove(file.filename)
      throw error
    }
  })
  router.delete('/media/:id', async (req, res) => {
    const row = db.prepare('DELETE FROM media WHERE id = ? RETURNING filename').get(v.id.parse(req.params.id))
    if (row) await uploads.remove(String(row.filename))
    res.json({ ok: true })
  })

  return router
}
