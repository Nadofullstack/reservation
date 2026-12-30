import { existsSync } from 'node:fs'
import path from 'node:path'
import express, { type Express } from 'express'

/** Sert le site compilé (après « npm run build » dans frontend), s'il existe. */
export function serveSite(app: Express, siteDir?: string) {
  if (!siteDir || !existsSync(path.join(siteDir, 'index.html'))) return
  app.use('/assets', express.static(path.join(siteDir, 'assets'), { maxAge: '1y', immutable: true, fallthrough: false }))
  app.use(express.static(siteDir))
  app.get('/{*page}', (_req, res) => { res.sendFile('index.html', { root: siteDir }) })
}
