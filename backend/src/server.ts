import path from 'node:path'
import { createApp } from './app.ts'
import { expirePending } from './domain/bookings.ts'
import { openDb } from './db/database.ts'

const dataDir = path.resolve(process.env.DATA_DIR ?? './data')
const db = await openDb(process.env.MONGO_URI)
const port = Number(process.env.PORT ?? 4000)

const app = createApp({
  db,
  uploadsDir: path.join(dataDir, 'uploads'),
  siteDir: path.resolve(import.meta.dirname, '../../frontend/dist'),
  production: process.env.NODE_ENV === 'production',
  trustProxy: Number(process.env.TRUST_PROXY ?? 0),
})
setInterval(() => expirePending(db).catch(console.error), 60_000).unref()

const server = app.listen(port, async (error) => {
  if (error) throw error
  console.log(`Serveur du salon : http://localhost:${port}`)
  if (!(await db.admins.findOne())) {
    console.log('Aucun compte admin. Créez-le avec : npm run create-admin')
  }
})

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.on(signal, () => {
    server.close(async () => {
      await db.close()
      process.exit(0)
    })
    server.closeIdleConnections()
  })
}
