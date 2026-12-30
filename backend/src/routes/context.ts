import type { RequestHandler } from 'express'
import type { Db } from '../db/database.ts'
import type { createUploads } from '../lib/uploads.ts'

/** Ce dont chaque groupe de routes a besoin. */
export type Context = {
  db: Db
  uploads: ReturnType<typeof createUploads>
  production: boolean
  /** Crée une limite de requêtes : minutes, nombre maximum, message d'erreur. */
  limit: (minutes: number, max: number, message: string, onlyFailures?: boolean) => RequestHandler
}
