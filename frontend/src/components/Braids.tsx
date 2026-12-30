import { useReducedMotion } from 'framer-motion'
import * as m from 'framer-motion/m'
import { ease } from '../lib/animations.ts'

/** Tresse dessinée : mèches alternées, chacune passant sur la précédente. */
export function Braid({ links = 14, className = '' }: { links?: number; className?: string }) {
  return (
    <svg className={`braid ${className}`} viewBox={`0 0 60 ${links * 17 + 26}`} aria-hidden="true">
      {Array.from({ length: links }, (_, i) => (
        <path
          key={i}
          transform={`translate(30 ${i * 17 + 4}) scale(${i % 2 ? -1 : 1} 1)`}
          d="M-9 34 C-13 18 2 1 21 0 C27 13 14 32 -9 34 Z M-4 27 C0 17 8 9 17 5 M-2 30 C8 25 16 17 20 8"
        />
      ))}
    </svg>
  )
}

/** Rideau de tresses qui descend du haut de la page. */
export function HangingBraids() {
  const calm = useReducedMotion()
  return (
    <div className="hero-braids" aria-hidden="true">
      {[24, 30, 21, 27].map((links, i) => (
        <m.div key={links} initial={calm ? false : { clipPath: 'inset(0% 0% 100% 0%)' }} animate={{ clipPath: 'inset(0% 0% 0% 0%)' }}
          transition={{ duration: 1.4, delay: i * 0.12, ease }}>
          <Braid links={links} />
        </m.div>
      ))}
    </div>
  )
}
