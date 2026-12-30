import type { TargetAndTransition, Variants } from 'framer-motion'

/** Réglages communs : des mouvements courts et identiques partout. */
export const ease = [0.2, 0.7, 0.2, 1] as const

/** À utiliser avec {...pageIn}, {...appear} ou {...pop} sur un élément « m. ». */
export const pageIn = { initial: { opacity: 0, y: 12 }, animate: { opacity: 1, y: 0 }, transition: { duration: 0.35, ease } }
export const appear = { initial: { opacity: 0, y: 8 }, animate: { opacity: 1, y: 0 }, transition: { duration: 0.22, ease } }
export const pop = {
  initial: { opacity: 0, scale: 0.94 }, animate: { opacity: 1, scale: 1 },
  transition: { type: 'spring' as const, duration: 0.45, bounce: 0.3 },
}

/** Une carte traitée se replie au lieu de disparaître d'un coup. */
export const leave: TargetAndTransition = {
  opacity: 0, height: 0, paddingTop: 0, paddingBottom: 0, marginBottom: 0, overflow: 'hidden',
  transition: { duration: 0.28, ease },
}

/** Enfants « rise » dans un parent « stagger » : ils arrivent l'un après l'autre. */
export const rise: Variants = { hidden: { opacity: 0, y: 18 }, show: { opacity: 1, y: 0 } }
export const stagger = (step: number, delay = 0): Variants => ({
  hidden: {}, show: { transition: { staggerChildren: step, delayChildren: delay } },
})
