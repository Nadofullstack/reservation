import { type CSSProperties, useState } from 'react'
import { isPreview, type Look, themeStyle } from '../lib/theme.ts'

/** Morceaux du N : leur tracé, puis leur trajet (x, y, rotation) quand il éclate. */
const PIECES: [points: string, x: number, y: number, turn: number][] = [
  ['18,14 36,14 36,36 18,44', -34, -26, -50],
  ['18,44 36,36 36,60 18,66', -44, 2, 35],
  ['18,66 36,60 36,86 18,86', -30, 30, -40],
  ['18,14 38,14 52.7,38 32.7,38', -8, -40, 45],
  ['32.7,38 52.7,38 67.3,62 47.3,62', 6, 14, 90],
  ['47.3,62 67.3,62 82,86 62,86', 8, 42, -45],
  ['64,14 82,14 82,40 64,34', 32, -30, 50],
  ['64,34 82,40 82,62 64,66', 44, -2, -35],
  ['64,66 82,62 82,86 64,86', 32, 28, 40],
]
const SPARKS = Array.from({ length: 12 }, (_, i) => i * 30 + 15)

// Une seule fois par chargement : pas de nouvelle intro en revenant sur l'accueil.
let played = false

/** Intro du site : le N éclate trois fois, puis laisse place à la page (voir splash.css). */
export function Splash({ theme }: { theme?: Look }) {
  const [visible, setVisible] = useState(
    () => !played && !isPreview && !matchMedia('(prefers-reduced-motion: reduce)').matches,
  )
  if (!visible) return null
  return (
    <div className="splash" style={theme && themeStyle(theme)} aria-hidden="true"
      onAnimationEnd={(e) => {
        // Les animations des morceaux remontent aussi jusqu'ici.
        if (e.target !== e.currentTarget) return
        played = true
        setVisible(false)
      }}>
      <svg viewBox="0 0 100 100">
        <circle className="splash-ring" cx="50" cy="50" r="50" />
        {SPARKS.map((angle) => (
          <g key={angle} transform={`rotate(${angle} 50 50)`}><circle className="splash-spark" cx="50" cy="50" r="2.4" /></g>
        ))}
        <g className="splash-letter">
          {PIECES.map(([points, x, y, turn]) => (
            <polygon key={points} points={points}
              style={{ '--x': `${x}px`, '--y': `${y}px`, '--turn': `${turn}deg` } as CSSProperties} />
          ))}
        </g>
      </svg>
    </div>
  )
}
