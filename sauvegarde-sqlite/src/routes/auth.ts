import { Router } from 'express'
import { transaction } from '../db/database.ts'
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
    const admin = db.prepare('SELECT * FROM admins WHERE email = ?').get(body.email.trim().toLowerCase()) as
      { id: number; email: string; password_hash: string } | undefined
    const ok = await verifyPassword(body.password, admin?.password_hash)
    if (!ok || !admin) throw new HttpError(401, 'E-mail ou mot de passe incorrect')
    openSession(db, res, admin.id, production)
    res.json({ email: admin.email })
  })

  const account = Router()
  account.get('/me', (_req, res) => { res.json({ email: res.locals.admin.email }) })
  account.post('/logout', (req, res) => {
    db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(hashToken(readToken(req.headers.cookie)!))
    res.clearCookie(COOKIE, cookieOptions(production)).json({ ok: true })
  })
  account.post('/password', loginLimit, async (req, res) => {
    const body = v.passwordBody.parse(req.body)
    if (!(await verifyPassword(body.current, res.locals.admin.password_hash))) {
      throw new HttpError(400, 'Mot de passe actuel incorrect')
    }
    const hash = await hashPassword(body.next)
    transaction(db, () => {
      db.prepare('UPDATE admins SET password_hash = ? WHERE id = ?').run(hash, res.locals.admin.id)
      // Les autres appareils sont déconnectés.
      db.prepare('DELETE FROM sessions WHERE admin_id = ?').run(res.locals.admin.id)
    })
    openSession(db, res, res.locals.admin.id, production)
    res.json({ ok: true })
  })

  return { login, account }
}
