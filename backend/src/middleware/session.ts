import type { RequestHandler, Response } from 'express'
import type { Db } from '../db/database.ts'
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
export async function openSession(db: Db, res: Response, adminId: number, production: boolean) {
  const token = newToken()
  await db.sessions.insertOne({
    _id: hashToken(token), admin_id: adminId, expires_at: new Date(Date.now() + SESSION_MS),
  })
  res.cookie(COOKIE, token, { ...cookieOptions(production), maxAge: SESSION_MS })
}

/** Laisse passer seulement l'admin connectée ; la met dans res.locals.admin. */
export const requireAdmin = (db: Db): RequestHandler => async (req, res, next) => {
  const token = readToken(req.headers.cookie)
  const session = token && await db.sessions.findOne({ _id: hashToken(token), expires_at: { $gt: new Date() } })
  const admin = session && await db.admins.findOne({ _id: session.admin_id })
  if (!admin) throw new HttpError(401, 'Connectez-vous pour continuer', 'LOGIN')
  res.locals.admin = admin
  next()
}
