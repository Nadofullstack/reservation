import { randomUUID } from 'node:crypto'
import { mkdirSync } from 'node:fs'
import { open, rename, rm } from 'node:fs/promises'
import path from 'node:path'
import multer from 'multer'
import { HttpError } from './errors.ts'

const MB = 1024 * 1024
const MAX_IMAGE = 10 * MB
export const MAX_VIDEO = 80 * MB

/** Le type vient du contenu du fichier, jamais du nom ou du type annoncés par le navigateur. */
function detect(head: Buffer): { kind: 'image' | 'video'; ext: string } | null {
  const ascii = (from: number, to: number) => head.toString('latin1', from, to)
  if (head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff) return { kind: 'image', ext: 'jpg' }
  if (head.toString('hex', 0, 8) === '89504e470d0a1a0a') return { kind: 'image', ext: 'png' }
  if (ascii(0, 4) === 'RIFF' && ascii(8, 12) === 'WEBP') return { kind: 'image', ext: 'webp' }
  if (head.toString('hex', 0, 4) === '1a45dfa3') return { kind: 'video', ext: 'webm' }
  // MP4 et vidéos d'iPhone (« qt  ») ; les photos HEIC partagent cet en-tête et sont refusées.
  if (ascii(4, 8) === 'ftyp' && /^(isom|iso\d|mp4\d|avc1|M4V |MSNV|qt {2})$/.test(ascii(8, 12))) {
    return { kind: 'video', ext: 'mp4' }
  }
  return null
}

export function createUploads(dir: string) {
  const tmp = path.join(dir, '..', 'tmp')
  mkdirSync(dir, { recursive: true })
  mkdirSync(tmp, { recursive: true })
  return {
    receive: multer({
      storage: multer.diskStorage({ destination: tmp, filename: (_req, _file, cb) => cb(null, randomUUID()) }),
      limits: { fileSize: MAX_VIDEO, files: 1, fields: 0 },
    }).single('file'),

    async store(file: Express.Multer.File | undefined) {
      if (!file) throw new HttpError(400, 'Choisissez une photo ou une vidéo')
      try {
        const head = Buffer.alloc(16)
        const handle = await open(file.path)
        await handle.read(head, 0, 16, 0).finally(() => handle.close())
        const type = detect(head)
        if (!type) throw new HttpError(415, 'Format non accepté. Utilisez JPG, PNG, WebP, MP4 ou WebM.')
        if (type.kind === 'image' && file.size > MAX_IMAGE) throw new HttpError(413, 'Photo trop lourde (10 Mo maximum)')
        const filename = `${randomUUID()}.${type.ext}`
        await rename(file.path, path.join(dir, filename))
        return { kind: type.kind, filename }
      } finally {
        await rm(file.path, { force: true })
      }
    },

    remove: (filename: string) => rm(path.join(dir, path.basename(filename)), { force: true }),
  }
}
