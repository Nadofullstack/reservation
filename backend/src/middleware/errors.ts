import type { ErrorRequestHandler } from 'express'
import { MulterError } from 'multer'
import { z } from 'zod'
import { HttpError } from '../lib/errors.ts'
import { MAX_VIDEO } from '../lib/uploads.ts'

/** Transforme toute erreur en réponse JSON claire, sans fuite de détails techniques. */
export const onError: ErrorRequestHandler = (error, _req, res, next) => {
  if (res.headersSent) return next(error)
  if (error instanceof HttpError) {
    res.status(error.status).json({ error: error.message, code: error.code })
  } else if (error instanceof z.ZodError) {
    res.status(400).json({ error: error.issues[0].message })
  } else if (error instanceof MulterError) {
    const tooBig = error.code === 'LIMIT_FILE_SIZE'
    res.status(tooBig ? 413 : 400).json({
      error: tooBig ? `Fichier trop lourd (${MAX_VIDEO / 1024 / 1024} Mo maximum)` : 'Envoi du fichier refusé',
    })
  } else if (error?.status >= 400 && error?.status < 500) {
    res.status(error.status).json({ error: 'Requête invalide' })
  } else {
    console.error(error)
    res.status(500).json({ error: 'Une erreur est survenue. Réessayez dans un instant.' })
  }
}
