import type { DatabaseSync } from 'node:sqlite'
import express from 'express'
import { HttpError } from './lib/errors.ts'
import { createUploads } from './lib/uploads.ts'
import { onError } from './middleware/errors.ts'
import { limiter, noStore, requireSalonHeader, securityHeaders } from './middleware/security.ts'
import { requireAdmin } from './middleware/session.ts'
import { authRoutes } from './routes/auth.ts'
import { bookingRoutes } from './routes/bookings.ts'
import type { Context } from './routes/context.ts'
import { planningRoutes } from './routes/planning.ts'
import { publicRoutes } from './routes/public.ts'
import { serviceRoutes } from './routes/services.ts'
import { settingsRoutes } from './routes/settings.ts'
import { serveSite } from './routes/site.ts'
import { themeRoutes } from './routes/themes.ts'

type Config = {
  db: DatabaseSync
  uploadsDir: string
  /** Dossier du site compilé, servi par la même adresse que l'API. */
  siteDir?: string
  production?: boolean
  trustProxy?: number
  /** Désactivé seulement dans les tests. */
  limits?: boolean
}

/** Assemble le serveur : sécurité, API publique, espace admin, puis le site. */
export function createApp({ db, uploadsDir, siteDir, production = false, trustProxy = 0, limits = true }: Config) {
  const app = express()
  const ctx: Context = { db, uploads: createUploads(uploadsDir), production, limit: limiter(limits) }
  app.set('trust proxy', trustProxy)
  app.use(securityHeaders(production))

  // Photos et vidéos envoyées par l'admin.
  app.use('/uploads', express.static(uploadsDir, { index: false, maxAge: '30d', immutable: true }))
  app.use('/uploads', (_req, _res, next) => next(new HttpError(404, 'Fichier introuvable')))

  const api = express.Router()
  app.use('/api', api)
  api.use(noStore)
  api.use(ctx.limit(1, 240, 'Trop de requêtes. Patientez une minute.'))
  api.use(requireSalonHeader)
  api.use(express.json({ limit: '50kb' }))

  const auth = authRoutes(ctx)
  api.use(publicRoutes(ctx))
  api.use(auth.login)

  // Espace admin : tout ce qui suit exige une session valide.
  const admin = express.Router()
  api.use('/admin', requireAdmin(db), admin)
  admin.use(auth.account)
  admin.use(bookingRoutes(ctx))
  admin.use(serviceRoutes(ctx))
  admin.use(planningRoutes(ctx))
  admin.use(themeRoutes(ctx))
  admin.use(settingsRoutes(ctx))

  api.use((_req, _res, next) => next(new HttpError(404, 'Adresse inconnue')))

  serveSite(app, siteDir)
  app.use(onError)
  return app
}
