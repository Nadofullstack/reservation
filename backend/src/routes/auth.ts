import { Router } from 'express'
import { HttpError } from '../lib/errors.ts'
import { hashPassword, hashToken, verifyPassword } from '../lib/security.ts'
import * as v from '../lib/validation.ts'
import { COOKIE, cookieOptions, openSession, readToken } from '../middleware/session.ts'
import type { Context } from './context.ts'

/**
 * Connexion de l'admin.
 * `login` est public ; `account` (me, logout, password) se monte derrière requireAdmin.
 */
export function authRoutes({ db, limit, production }: Context) {
  // Une seule limite pour la connexion et le changement de mot de passe.
  const loginLimit = limit(15, 8, 'Trop de tentatives. Réessayez dans 15 minutes.', true)

  const login = Router()
  login.post('/admin/login', loginLimit, async (req, res) => {
    const body = v.loginBody.parse(req.body)
    const admin = await db.admins.findOne({ email: body.email.trim().toLowerCase() })
    const ok = await verifyPassword(body.password, admin?.password_hash)
    if (!ok || !admin) throw new HttpError(401, 'E-mail ou mot de passe incorrect')
    await openSession(db, res, admin._id, production)
    res.json({ email: admin.email })
  })

  const account = Router()
  account.get('/me', (_req, res) => { res.json({ email: res.locals.admin.email }) })
  account.post('/logout', async (req, res) => {
    await db.sessions.deleteOne({ _id: hashToken(readToken(req.headers.cookie)!) })
    res.clearCookie(COOKIE, cookieOptions(production)).json({ ok: true })
  })
  account.post('/password', loginLimit, async (req, res) => {
    const body = v.passwordBody.parse(req.body)
    if (!(await verifyPassword(body.current, res.locals.admin.password_hash))) {
      throw new HttpError(400, 'Mot de passe actuel incorrect')
    }
    const hash = await hashPassword(body.next)
    await db.admins.updateOne({ _id: res.locals.admin._id }, { $set: { password_hash: hash } })
    // Les autres appareils sont déconnectés.
    await db.sessions.deleteMany({ admin_id: res.locals.admin._id })
    await openSession(db, res, res.locals.admin._id, production)
    res.json({ ok: true })
  })

  return { login, account }
}
