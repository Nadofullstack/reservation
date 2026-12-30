import type { ReactNode } from 'react'
import type { Decoration } from '../lib/theme.ts'

const SHAPES: Record<Exclude<Decoration, 'none'>, ReactNode> = {
  snow: (
    <g fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
      {[0, 60, 120].map((a) => <path key={a} transform={`rotate(${a} 16 16)`} d="M16 3v26M12.5 6l3.5 3.5L19.5 6M12.5 26l3.5-3.5 3.5 3.5" />)}
    </g>
  ),
  stars: <path fill="currentColor" d="M16 2c1.5 9 5 12.5 14 14-9 1.5-12.5 5-14 14-1.5-9-5-12.5-14-14 9-1.5 12.5-5 14-14Z" />,
  hearts: <path fill="currentColor" d="M16 28C6 20.5 3 16 3 11.5 3 7.5 6 5 9.5 5c2.7 0 5 1.5 6.5 4 1.5-2.5 3.8-4 6.5-4C26 5 29 7.5 29 11.5 29 16 26 20.5 16 28Z" />,
  eggs: <path fill="currentColor" fillRule="evenodd" d="M16 2c6 0 11 9 11 16.5S22.5 30 16 30 5 26 5 18.5 10 2 16 2ZM6.8 15l3 3 3.1-3 3.1 3 3.1-3 3.1 3 3-3-.5-2.2-2.5 2.5-3.1-3-3.1 3-3.1-3-3.1 3-2.5-2.5Z" />,
  flowers: (
    <g fill="currentColor">
      {[0, 72, 144, 216, 288].map((a) => <ellipse key={a} transform={`rotate(${a} 16 16)`} cx="16" cy="8" rx="4.6" ry="6" opacity=".85" />)}
      <circle cx="16" cy="16" r="3.6" fill="var(--deep)" />
    </g>
  ),
  balloons: (
    <>
      <path fill="currentColor" d="M16 1c5.5 0 9 4.2 9 9.5S20.5 21 16 21s-9-5.2-9-10.5S10.5 1 16 1ZM14 21h4l1 2.5h-6Z" />
      <path fill="none" stroke="currentColor" strokeWidth="1" d="M16 23.5c-2.5 3 2.5 5 0 8" />
    </>
  ),
}

/** Position (% du bandeau), taille en px et rythme : fixes, pour un décor équilibré à chaque visite. */
const SPOTS = [
  [6, 12, 26, 7], [19, 30, 16, 9], [31, 9, 20, 8], [44, 24, 30, 10], [52, 6, 15, 7], [90, 84, 22, 9],
  [58, 46, 18, 11], [68, 74, 28, 8], [78, 88, 16, 10], [94, 58, 18, 8], [62, 90, 20, 9], [97, 10, 24, 10],
]

export function Decorations({ kind }: { kind: Decoration }) {
  const shape = kind === 'none' ? null : SHAPES[kind]
  if (!shape) return null
  return (
    <div className="decorations" aria-hidden="true">
      {SPOTS.map(([left, top, size, seconds], i) => (
        <svg key={i} viewBox="0 0 32 32" width={size} height={size}
          style={{ left: `${left}%`, top: `${top}%`, animationDuration: `${seconds}s`, animationDelay: `-${i}s` }}>
          {shape}
        </svg>
      ))}
    </div>
  )
}
