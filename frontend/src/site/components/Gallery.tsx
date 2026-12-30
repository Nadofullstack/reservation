import { useReducedMotion } from 'framer-motion'
import { useEffect, useRef, useState } from 'react'
import type { Media } from '../../lib/api.ts'

const DELAY_MS = 4000

const Icon = ({ d }: { d: string }) => (
  <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
    <path d={d} fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
)

/** Diaporama : avance tout seul, et se glisse au doigt. Il attend quand on survole l'image ou qu'une vidéo joue. */
export function Gallery({ media, name }: { media: Media[]; name: string }) {
  const calm = useReducedMotion()
  const track = useRef<HTMLDivElement>(null)
  const [index, setIndex] = useState(0)
  const [stopped, setStopped] = useState(false)
  const [held, setHeld] = useState(false)
  const [playing, setPlaying] = useState(false)
  const count = media.length
  const running = count > 1 && !calm && !stopped && !held && !playing

  function show(target: number) {
    const el = track.current
    if (!el) return
    el.scrollTo({ left: ((target + count) % count) * el.clientWidth, behavior: calm ? 'instant' : 'smooth' })
  }

  useEffect(() => {
    if (!running) return
    // Le compte repart à zéro à chaque changement d'image, automatique ou non.
    const timer = setInterval(() => {
      const el = track.current
      if (el && !document.hidden) el.scrollTo({ left: ((index + 1) % count) * el.clientWidth, behavior: 'smooth' })
    }, DELAY_MS)
    return () => clearInterval(timer)
  }, [running, index, count])

  function onScroll() {
    const el = track.current!
    const next = Math.round(el.scrollLeft / el.clientWidth)
    if (next === index) return
    setIndex(next)
    // Une vidéo qu'on ne voit plus se met en pause.
    el.querySelectorAll('video').forEach((video) => video.pause())
  }

  return (
    <section
      className="gallery" aria-roledescription="diaporama" aria-label={`Photos et vidéos : ${name}`}
      onPointerEnter={(e) => { if (e.pointerType === 'mouse') setHeld(true) }}
      onPointerLeave={(e) => { if (e.pointerType === 'mouse') setHeld(false) }}
      onTouchStart={() => setHeld(true)} onTouchEnd={() => setHeld(false)} onTouchCancel={() => setHeld(false)}
      onFocus={(e) => { if (e.target.matches(':focus-visible')) setHeld(true) }}
      onBlur={() => setHeld(false)}
    >
      <div className="gallery-frame">
        <div ref={track} className="gallery-track" onScroll={onScroll}>
          {media.map((x, i) => (
            <div key={x.id} className="slide" inert={i !== index}>
              {x.kind === 'image'
                ? <img src={x.url} alt={`${name}, photo ${i + 1}`} loading={i > 1 ? 'lazy' : undefined} />
                : (
                  <video src={`${x.url}#t=0.1`} controls playsInline preload="metadata" aria-label={`Vidéo : ${name}`}
                    onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)} onEnded={() => setPlaying(false)} />
                )}
            </div>
          ))}
        </div>
        {count > 1 && <>
          <button type="button" className="arrow before" aria-label="Image précédente" onClick={() => show(index - 1)}><Icon d="M15 5l-7 7 7 7" /></button>
          <button type="button" className="arrow after" aria-label="Image suivante" onClick={() => show(index + 1)}><Icon d="M9 5l7 7-7 7" /></button>
        </>}
      </div>
      {count > 1 && (
        <div className="gallery-nav">
          {media.map((x, i) => (
            <button key={x.id} type="button" className="dot" aria-label={`Image ${i + 1} sur ${count}`} aria-current={i === index} onClick={() => show(i)} />
          ))}
          {!calm && (
            <button type="button" className="quiet" aria-label={stopped ? 'Reprendre le défilement' : 'Arrêter le défilement'} onClick={() => setStopped(!stopped)}>
              <Icon d={stopped ? 'M8 5l11 7-11 7z' : 'M8 5v14M16 5v14'} />
            </button>
          )}
        </div>
      )}
    </section>
  )
}
