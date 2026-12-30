import { Router } from 'express'
import * as themes from '../domain/themes.ts'
import { HttpError } from '../lib/errors.ts'
import * as v from '../lib/validation.ts'
import type { Context } from './context.ts'

/** Admin : thèmes de saison, leurs dates et leurs images. */
export function themeRoutes({ db, uploads }: Context) {
  const router = Router()
  const removeFiles = (files: string[]) => Promise.all(files.map((f) => uploads.remove(f)))

  router.get('/themes', async (_req, res) => { res.json(await themes.listThemes(db)) })
  router.post('/themes/:id/duplicate', async (req, res) => {
    res.status(201).json(await themes.duplicateTheme(db, v.id.parse(req.params.id)))
  })
  router.put('/themes/:id', async (req, res) => {
    res.json(await themes.updateTheme(db, v.id.parse(req.params.id), v.themeBody.parse(req.body)))
  })
  router.delete('/themes/:id', async (req, res) => {
    await removeFiles(await themes.deleteTheme(db, v.id.parse(req.params.id)))
    res.json({ ok: true })
  })

  router.put('/themes/:id/period', async (req, res) => {
    res.json(await themes.scheduleTheme(db, v.id.parse(req.params.id), v.periodBody.parse(req.body)))
  })
  router.delete('/themes/:id/period', async (req, res) => {
    res.json(await themes.scheduleTheme(db, v.id.parse(req.params.id), null))
  })

  router.post('/themes/:id/:slot', uploads.receive, async (req, res) => {
    const file = await uploads.store(req.file)
    try {
      if (file.kind !== 'image') throw new HttpError(415, 'Choisissez une image JPG, PNG ou WebP')
      const themeId = v.id.parse(req.params.id)
      const old = await themes.setImage(db, themeId, v.imageSlot.parse(req.params.slot), file.filename)
      await removeFiles(old)
      res.status(201).json(await themes.themeView(db, themeId))
    } catch (error) {
      await uploads.remove(file.filename)
      throw error
    }
  })
  router.delete('/themes/:id/:slot', async (req, res) => {
    const themeId = v.id.parse(req.params.id)
    await removeFiles(await themes.setImage(db, themeId, v.imageSlot.parse(req.params.slot), null))
    res.json(await themes.themeView(db, themeId))
  })

  return router
}
