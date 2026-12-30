import helmet from 'helmet'
import { rateLimit } from 'express-rate-limit'
import type { RequestHandler } from 'express'
import { HttpError } from '../lib/errors.ts'

/** En-têtes de sécurité du navigateur (CSP, HSTS…). */
export const securityHeaders = (production: boolean) => helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      imgSrc: ["'self'", 'data:', 'blob:'],
      mediaSrc: ["'self'", 'blob:'],
      styleSrc: ["'self'", "'unsafe-inline'"],
      fontSrc: ["'self'", 'data:'],
      upgradeInsecureRequests: production ? [] : null,
    },
  },
  strictTransportSecurity: production,
})

/** Fabrique de limites de requêtes. `enabled` vaut false seulement dans les tests. */
export const limiter = (enabled: boolean) =>
  (minutes: number, max: number, message: string, onlyFailures = false) =>
    rateLimit({
      windowMs: minutes * 60_000, limit: max, standardHeaders: true, legacyHeaders: false,
      skip: () => !enabled, skipSuccessfulRequests: onlyFailures, message: { error: message },
    })

/** Pas de cache pour les réponses de l'API. */
export const noStore: RequestHandler = (_req, res, next) => { res.set('Cache-Control', 'no-store'); next() }

// Un autre site ne peut pas ajouter cet en-tête : cela bloque les requêtes forgées (CSRF),
// en plus du cookie SameSite=Strict.
export const requireSalonHeader: RequestHandler = (req, _res, next) => {
  const safe = req.method === 'GET' || req.method === 'HEAD'
  next(safe || req.get('X-Salon') === '1' ? undefined : new HttpError(403, 'Requête refusée'))
}
