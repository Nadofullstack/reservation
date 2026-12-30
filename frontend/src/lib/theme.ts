import type { CSSProperties } from 'react'

export type Colors = { primary: string; secondary: string; background: string; text: string; button: string }
export type Decoration = 'none' | 'snow' | 'stars' | 'hearts' | 'eggs' | 'flowers' | 'balloons'
export type Look = {
  colors: Colors; titleFont: string; textFont: string; decoration: Decoration; welcome: string; announcement: string
}
export type Theme = Look & { logoUrl: string | null; bannerUrl: string | null }

/** Listes validées : le serveur refuse toute autre valeur. */
export const TITLE_FONTS: Record<string, { label: string; css: string }> = {
  bricolage: { label: 'Bricolage (moderne)', css: "'Bricolage Grotesque Variable', sans-serif" },
  fraunces: { label: 'Fraunces (élégante)', css: "'Fraunces Variable', serif" },
  baloo: { label: 'Baloo (ronde)', css: "'Baloo 2 Variable', sans-serif" },
  dancing: { label: 'Dancing Script (manuscrite)', css: "'Dancing Script Variable', cursive" },
}
export const TEXT_FONTS: Record<string, { label: string; css: string }> = {
  figtree: { label: 'Figtree (moderne)', css: "'Figtree Variable', sans-serif" },
  nunito: { label: 'Nunito (douce)', css: "'Nunito Variable', sans-serif" },
  lora: { label: 'Lora (classique)', css: "'Lora Variable', serif" },
}
export const DECORATIONS: Record<Decoration, string> = {
  none: 'Aucune', snow: 'Flocons', stars: 'Étoiles', hearts: 'Cœurs', eggs: 'Œufs de Pâques', flowers: 'Fleurs', balloons: 'Ballons',
}

function luminance(hex: string) {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}
/** Rapport de contraste WCAG, de 1 (illisible) à 21. */
export function contrast(a: string, b: string) {
  const [high, low] = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (high + 0.05) / (low + 0.05)
}
const readableOn = (background: string) => (contrast(background, '#ffffff') >= contrast(background, '#1a1218') ? '#ffffff' : '#1a1218')

/** Variables CSS du thème. Les nuances (bordures, fonds légers) en découlent dans index.css. */
export function themeStyle({ colors: c, titleFont, textFont }: Look) {
  return {
    '--deep': c.primary, '--on-deep': readableOn(c.primary),
    '--accent': c.secondary, '--on-accent': readableOn(c.secondary),
    '--bg': c.background, '--ink': c.text,
    '--primary': c.button, '--on-primary': readableOn(c.button),
    '--title': (TITLE_FONTS[titleFont] ?? TITLE_FONTS.bricolage).css,
    '--text': (TEXT_FONTS[textFont] ?? TEXT_FONTS.figtree).css,
    colorScheme: luminance(c.background) < 0.18 ? 'dark' : 'light',
  } as CSSProperties
}

export function readabilityWarnings({ colors: c }: Look): string[] {
  const checks: [string, string, number, string][] = [
    [c.text, c.background, 4.5, 'Le texte se lit mal sur le fond.'],
    [c.button, c.background, 4.5, 'Les liens et les boutons ressortent mal sur le fond.'],
    [c.secondary, c.primary, 3, 'La couleur secondaire ressort mal sur la couleur principale.'],
  ]
  return checks.filter(([a, b, min]) => contrast(a, b) < min).map(([, , , message]) => `${message} Choisissez des couleurs plus éloignées.`)
}

/**
 * Aperçu : l'espace admin affiche le vrai site dans un cadre et lui envoie
 * le thème en cours d'édition, sans rien enregistrer.
 */
export const PREVIEW_URL = '/?apercu'
export const isPreview = window.parent !== window && location.search === '?apercu'
export type PreviewMessage = { type: 'salon:theme'; theme: Theme }
export const PREVIEW_READY = 'salon:apercu-pret'
