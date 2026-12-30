import type { DatabaseSync } from 'node:sqlite'
import type { RequestHandler, Response } from 'express'
import { HttpError } from '../lib/errors.ts'
import { hashToken, newToken } from '../lib/security.ts'

export const COOKIE = 'salon_admin'
const SESSION_MS = 7 * 24 * 3600 * 1000

/** Lit le jeton de session dans l'en-tête Cookie. */
export const readToken = (header = '') =>
  header.split(/;\s*/).find((c) => c.startsWith(`${COOKIE}=`))?.slice(COOKIE.length + 1)

export const cookieOptions = (production: boolean) =>
  ({ httpOnly: true, sameSite: 'strict', secure: production, path: '/api' }) as const

/** Ouvre une session de 7 jours. Seule l'empreinte du jeton est gardée en base. */
export function openSession(db: DatabaseSync, res: Response, adminId: number, production: boolean) {
  const token = newToken()
  db.prepare('DELETE FROM sessions WHERE expires_at < ?').run(Date.now())
  db.prepare('INSERT INTO sessions VALUES (?, ?, ?)').run(hashToken(token), adminId, Date.now() + SESSION_MS)
  res.cookie(COOKIE, token, { ...cookieOptions(production), maxAge: SESSION_MS })
}

/** Laisse passer seulement l'admin connectée ; la met dans res.locals.admin. */
export const requireAdmin = (db: DatabaseSync): RequestHandler => (req, res, next) => {
  const token = readToken(req.headers.cookie)
  const row = token && db.prepare(
    `SELECT a.id, a.email, a.password_hash FROM sessions s JOIN admins a ON a.id = s.admin_id
     WHERE s.token_hash = ? AND s.expires_at > ?`,
  ).get(hashToken(token), Date.now())
  if (!row) throw new HttpError(401, 'Connectez-vous pour continuer', 'LOGIN')
  res.locals.admin = row
  next()
}
