/** Crée le compte admin, ou change son mot de passe s'il existe déjà. */
import { mkdirSync } from 'node:fs'
import path from 'node:path'
import { createInterface } from 'node:readline/promises'
import { z } from 'zod'
import { openDb } from './db/database.ts'
import { hashPassword } from './lib/security.ts'

const rl = createInterface({ input: process.stdin })
const lines = rl[Symbol.asyncIterator]()
const ask = async (question: string) => {
  process.stdout.write(question)
  return String((await lines.next()).value ?? '')
}
const email = z.email().safeParse((await ask('E-mail : ')).trim().toLowerCase())
const password = await ask("Mot de passe (12 caractères minimum, il s'affiche à l'écran) : ")
rl.close()

if (!email.success) {
  console.error('Adresse e-mail invalide.')
  process.exitCode = 1
} else if (password.length < 12 || password.length > 200) {
  console.error('Le mot de passe doit contenir au moins 12 caractères.')
  process.exitCode = 1
} else {
  const dataDir = path.resolve(process.env.DATA_DIR ?? './data')
  mkdirSync(dataDir, { recursive: true })
  const db = openDb(path.join(dataDir, 'salon.db'))
  db.prepare(
    `INSERT INTO admins (email, password_hash) VALUES (?, ?)
     ON CONFLICT (email) DO UPDATE SET password_hash = excluded.password_hash`,
  ).run(email.data, await hashPassword(password))
  // Un nouveau mot de passe déconnecte tous les appareils de ce compte.
  db.prepare('DELETE FROM sessions WHERE admin_id = (SELECT id FROM admins WHERE email = ?)').run(email.data)
  db.close()
  console.log('Compte admin enregistré. Connectez-vous sur la page /admin du site.')
}
