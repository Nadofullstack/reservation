/**
 * Les rendez-vous sont stockés en minutes « heure du salon » : l'heure affichée
 * à l'horloge du salon, encodée comme si elle était en UTC. Une réservation à
 * 8 h reste donc à 8 h quel que soit le fuseau du serveur ou de la cliente.
 */
export const DAY = 1440

export function nowMin(timeZone: string, at = new Date()): number {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-GB', {
      timeZone, hourCycle: 'h23',
      year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric',
    }).formatToParts(at).map((p) => [p.type, Number(p.value)]),
  )
  return Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute) / 60_000
}

/** « 2026-12-22 » ou « 2026-12-22T08:00 » → minutes ; null si la date n'existe pas. */
export function parseMin(text: string): number | null {
  const iso = text.length === 10 ? `${text}T00:00` : text
  if (!/^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(iso)) return null
  const ms = Date.parse(`${iso}:00Z`)
  if (Number.isNaN(ms) || new Date(ms).toISOString().slice(0, 16) !== iso) return null
  return ms / 60_000
}

export const formatMin = (min: number) => new Date(min * 60_000).toISOString().slice(0, 16)
export const formatDate = (min: number) => formatMin(min).slice(0, 10)
export const weekday = (min: number) => new Date(min * 60_000).getUTCDay()
