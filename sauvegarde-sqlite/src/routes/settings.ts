import { Router } from 'express'
import { getSettings, saveSettings, settingsSchema } from '../domain/settings.ts'
import type { Context } from './context.ts'

/** Admin : réglages du salon (nom, téléphone, délais…). */
export function settingsRoutes({ db }: Context) {
  const router = Router()

  router.get('/settings', (_req, res) => { res.json(getSettings(db)) })
  router.put('/settings', (req, res) => {
    const settings = settingsSchema.parse(req.body)
    saveSettings(db, settings)
    res.json(settings)
  })

  return router
}
