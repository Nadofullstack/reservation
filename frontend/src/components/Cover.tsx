import type { Media } from '../lib/api.ts'
import { Braid } from './Braids.tsx'

/** Première photo ou vidéo d'une coiffure, ou une tresse dessinée s'il n'y en a pas. */
export function Cover({ media, alt }: { media: Media[]; alt: string }) {
  const first = media[0]
  if (!first) return <div className="cover cover-empty"><Braid links={9} /></div>
  return first.kind === 'image'
    ? <img className="cover" src={first.url} alt={alt} loading="lazy" />
    : <video className="cover" src={`${first.url}#t=0.1`} muted playsInline preload="metadata" aria-label={alt} />
}
