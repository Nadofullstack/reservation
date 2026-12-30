/** Crée le compte admin, ou change son mot de passe s'il existe déjà. */
import { createInterface } from 'node:readline/promises'
import { z } from 'zod'
import { nextId, openDb } from './db/database.ts'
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
  const db = await openDb(process.env.MONGO_URI)
  const admin = await db.admins.findOneAndUpdate(
    { email: email.data },
    { $set: { password_hash: await hashPassword(password) }, $setOnInsert: { _id: await nextId(db, 'admins') } },
    { upsert: true, returnDocument: 'after' },
  )
  // Un nouveau mot de passe déconnecte tous les appareils de ce compte.
  await db.sessions.deleteMany({ admin_id: admin!._id })
  await db.close()
  console.log('Compte admin enregistré. Connectez-vous sur la page /admin du site.')
}
