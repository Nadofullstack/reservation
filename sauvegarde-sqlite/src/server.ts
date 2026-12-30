import { mkdirSync } from 'node:fs'
import path from 'node:path'
import { createApp } from './app.ts'
import { expirePending } from './domain/bookings.ts'
import { openDb } from './db/database.ts'

const dataDir = path.resolve(process.env.DATA_DIR ?? './data')
mkdirSync(dataDir, { recursive: true })
const db = openDb(path.join(dataDir, 'salon.db'))
const port = Number(process.env.PORT ?? 4000)

const app = createApp({
  db,
  uploadsDir: path.join(dataDir, 'uploads'),
  siteDir: path.resolve(import.meta.dirname, '../../frontend/dist'),
  production: process.env.NODE_ENV === 'production',
  trustProxy: Number(process.env.TRUST_PROXY ?? 0),
})
setInterval(() => expirePending(db), 60_000).unref()

const server = app.listen(port, (error) => {
  if (error) throw error
  console.log(`Serveur du salon : http://localhost:${port}`)
  if (!db.prepare('SELECT 1 FROM admins').get()) {
    console.log('Aucun compte admin. Créez-le avec : npm run create-admin')
  }
})

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.on(signal, () => {
    server.close(() => {
      db.close()
      process.exit(0)
    })
    server.closeIdleConnections()
  })
}
