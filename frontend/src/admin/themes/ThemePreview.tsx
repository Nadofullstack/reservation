import { useEffect, useRef, useState } from 'react'
import { PREVIEW_READY, PREVIEW_URL, type PreviewMessage, type Theme } from '../../lib/theme.ts'

const SCREENS = { mobile: { label: 'Téléphone', width: 390, height: 760 }, desktop: { label: 'Ordinateur', width: 1280, height: 860 } }

/** Le vrai site dans un cadre, avec le thème en cours de modification. */
export function ThemePreview({ theme }: { theme: Theme }) {
  const frame = useRef<HTMLIFrameElement>(null)
  const box = useRef<HTMLDivElement>(null)
  const [screen, setScreen] = useState<keyof typeof SCREENS>('mobile')
  const [available, setAvailable] = useState(390)
  const { width, height } = SCREENS[screen]
  const scale = Math.min(1, available / width)

  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => setAvailable(entry.contentRect.width))
    observer.observe(box.current!)
    return () => observer.disconnect()
  }, [])
  useEffect(() => {
    const send = () => {
      const message: PreviewMessage = { type: 'salon:theme', theme }
      frame.current?.contentWindow?.postMessage(message, location.origin)
    }
    const onMessage = (e: MessageEvent) => {
      if (e.origin === location.origin && e.source === frame.current?.contentWindow && e.data === PREVIEW_READY) send()
    }
    send()
    window.addEventListener('message', onMessage)
    return () => window.removeEventListener('message', onMessage)
  }, [theme])

  return (
    <section className="preview" aria-label="Aperçu">
      <div className="switch" role="group" aria-label="Écran de l’aperçu">
        {Object.entries(SCREENS).map(([id, s]) => (
          <button key={id} type="button" aria-pressed={id === screen} onClick={() => setScreen(id as keyof typeof SCREENS)}>{s.label}</button>
        ))}
      </div>
      <div ref={box} style={{ height: height * scale }}>
        {/* Sans « allow-forms », on ne peut pas réserver par erreur depuis l'aperçu. */}
        <iframe ref={frame} src={PREVIEW_URL} title="Aperçu du site" sandbox="allow-scripts allow-same-origin"
          style={{ width, height, transform: `scale(${scale})` }} />
      </div>
      <p className="fine">Aperçu seulement : les clientes voient les changements après l’enregistrement, pendant la période choisie.</p>
    </section>
  )
}
