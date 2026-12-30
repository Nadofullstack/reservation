/** Thèmes fournis avec l'application. Ils ne sont insérés qu'à la création de la base. */
export const TITLE_FONTS = ['bricolage', 'fraunces', 'baloo', 'dancing'] as const
export const TEXT_FONTS = ['figtree', 'nunito', 'lora'] as const
export const DECORATIONS = ['none', 'snow', 'stars', 'hearts', 'eggs', 'flowers', 'balloons'] as const

export type Look = {
  colors: {
    /** Bandeau d'accueil et pied de page. */
    primary: string
    /** Bandeau d'annonce, décorations, bouton d'accueil. */
    secondary: string
    background: string
    text: string
    button: string
  }
  titleFont: (typeof TITLE_FONTS)[number]
  textFont: (typeof TEXT_FONTS)[number]
  decoration: (typeof DECORATIONS)[number]
  /** Titre de la page d'accueil ; vide = titre habituel. */
  welcome: string
  /** Bandeau en haut de toutes les pages ; vide = pas de bandeau. */
  announcement: string
}

const look = (
  [primary, secondary, background, text, button]: string[],
  titleFont: Look['titleFont'], textFont: Look['textFont'], decoration: Look['decoration'], welcome = '',
): Look => ({
  colors: { primary, secondary, background, text, button }, titleFont, textFont, decoration, welcome, announcement: '',
})

export const PRESETS: { name: string; occasion: string | null; look: Look }[] = [
  { name: 'Par défaut', occasion: null, look: look(['#2b0f27', '#f0a41c', '#ffffff', '#241424', '#6a1f55'], 'bricolage', 'figtree', 'none') },
  { name: 'Noël', occasion: 'noel', look: look(['#123d2c', '#e8c468', '#fbfdfb', '#14261d', '#a61e2d'], 'fraunces', 'figtree', 'snow', 'Joyeuses fêtes !') },
  { name: 'Nouvel An', occasion: 'nouvel-an', look: look(['#10163a', '#f2cf63', '#ffffff', '#161a33', '#2f3a8f'], 'bricolage', 'figtree', 'stars', 'Bonne année !') },
  { name: 'Saint-Valentin', occasion: 'saint-valentin', look: look(['#5c0f2b', '#ff9db4', '#fffafb', '#33121d', '#b3204d'], 'dancing', 'nunito', 'hearts', 'Joyeuse Saint-Valentin !') },
  { name: 'Pâques', occasion: 'paques', look: look(['#3d2a6b', '#ffd95a', '#fdfcff', '#231b3a', '#6a45b8'], 'baloo', 'nunito', 'eggs', 'Joyeuses Pâques !') },
  { name: 'Fête des mères', occasion: 'meres', look: look(['#7a2e1f', '#ffc9a3', '#fffcfa', '#36190f', '#a5402a'], 'fraunces', 'lora', 'flowers', 'Bonne fête à toutes les mamans !') },
  { name: 'Rentrée', occasion: 'rentree', look: look(['#0f3b57', '#ffc233', '#ffffff', '#10273a', '#146087'], 'baloo', 'nunito', 'balloons', 'Prêtes pour la rentrée !') },
]

const DAY_MS = 86_400_000
const iso = (ms: number) => new Date(ms).toISOString().slice(0, 10)

/** Dimanche de Pâques (calendrier grégorien, algorithme de Butcher). */
export function easter(year: number): number {
  const a = year % 19, b = Math.floor(year / 100), c = year % 100
  const h = (19 * a + b - Math.floor(b / 4) - Math.floor((b - Math.floor((b + 8) / 25) + 1) / 3) + 15) % 30
  const l = (32 + 2 * (b % 4) + 2 * Math.floor(c / 4) - h - (c % 4)) % 7
  const n = h + l - 7 * Math.floor((a + 11 * h + 22 * l) / 451) + 114
  return Date.UTC(year, Math.floor(n / 31) - 1, (n % 31) + 1)
}

function period(occasion: string, year: number): [number, number] | null {
  switch (occasion) {
    case 'noel': return [Date.UTC(year, 11, 1), Date.UTC(year, 11, 26)]
    case 'nouvel-an': return [Date.UTC(year, 11, 27), Date.UTC(year + 1, 0, 3)]
    case 'saint-valentin': return [Date.UTC(year, 1, 7), Date.UTC(year, 1, 15)]
    case 'paques': return [easter(year) - 7 * DAY_MS, easter(year) + DAY_MS]
    case 'meres': {
      const last = Date.UTC(year, 4, 31)
      const sunday = last - new Date(last).getUTCDay() * DAY_MS
      return [sunday - 7 * DAY_MS, sunday]
    }
    case 'rentree': return [Date.UTC(year, 8, 1), Date.UTC(year, 8, 20)]
    default: return null
  }
}

/** Prochaines dates conseillées pour une fête, à partir d'aujourd'hui. */
export function suggest(occasion: string | null, today: string): { startDate: string; endDate: string } | null {
  if (!occasion) return null
  const year = Number(today.slice(0, 4))
  for (const y of [year - 1, year, year + 1]) {
    const dates = period(occasion, y)
    if (dates && iso(dates[1]) >= today) {
      const start = iso(dates[0])
      return { startDate: start < today ? today : start, endDate: iso(dates[1]) }
    }
  }
  return null
}
