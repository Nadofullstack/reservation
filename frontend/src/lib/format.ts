import type { AdminBooking, Status } from './api.ts'

/** Les heures reçues sont celles du salon : on les affiche telles quelles, sans conversion. */
const asDate = (wall: string) => new Date(`${wall.slice(0, 10)}T${wall.slice(11) || '00:00'}:00Z`)
export const format = (wall: string, options: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat('fr-FR', { ...options, timeZone: 'UTC' }).format(asDate(wall))

/** « +2290197000000 » → « +229 01 97 00 00 00 » ; les autres pays restent tels quels. */
export const phoneText = (phone: string) =>
  phone.startsWith('+229') ? `+229 ${phone.slice(4).replace(/(\d\d)(?=\d)/g, '$1 ')}` : phone
export const longDate = (wall: string) => format(wall, { weekday: 'long', day: 'numeric', month: 'long' })
export const time = (wall: string) => wall.slice(11).replace(':', ' h ').replace(/ 00$/, '').replace(/^0/, '')
export const dayParts = (wall: string) => ({
  weekday: format(wall, { weekday: 'short' }), day: format(wall, { day: 'numeric' }), month: format(wall, { month: 'short' }),
})

export const todayIn = (timeZone: string) => new Intl.DateTimeFormat('en-CA', { timeZone }).format(new Date())
export const addDays = (date: string, days: number) =>
  new Date(asDate(date).getTime() + days * 86_400_000).toISOString().slice(0, 10)

export const minToClock = (min: number) =>
  `${String(Math.floor(min / 60)).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`
/** 510 → « 8 h 30 » */
export const clockText = (min: number) => `${Math.floor(min / 60)}\u00a0h${min % 60 ? `\u00a0${String(min % 60).padStart(2, '0')}` : ''}`
export const clockToMin = (clock: string) => Number(clock.slice(0, 2)) * 60 + Number(clock.slice(3))

export const WEEKDAYS = ['Dimanche', 'Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi']
/** La semaine commence le lundi à l'affichage. */
export const WEEK_ORDER = [1, 2, 3, 4, 5, 6, 0]

export const STATUS: Record<Status, string> = {
  pending: 'En attente', confirmed: 'Confirmé', refused: 'Refusé', cancelled: 'Annulé',
  expired: 'Expiré', done: 'Terminé', no_show: 'Absente',
}

/** Lien qui ouvre WhatsApp avec un message prêt à envoyer à la cliente. */
export function whatsappLink(b: AdminBooking, kind: 'status' | 'moved' | 'reminder' = 'status') {
  const when = `${b.serviceName} du ${longDate(b.start)} à ${time(b.start)}`
  const reason = b.reason ? ` Motif : ${b.reason}.` : ''
  const text = kind === 'reminder'
    ? `Bonjour ${b.name}, petit rappel de votre rendez-vous ${when}. À bientôt !`
    : {
      confirmed: kind === 'moved'
        ? `Bonjour ${b.name}, votre rendez-vous a changé de date : ${when}.`
        : `Bonjour ${b.name}, votre rendez-vous ${when} est confirmé.`,
      refused: `Bonjour ${b.name}, nous ne pouvons pas accepter votre demande ${when}.${reason}`,
      cancelled: `Bonjour ${b.name}, votre rendez-vous ${when} est annulé.${reason}`,
    }[b.status as string] ?? `Bonjour ${b.name}, à propos de votre rendez-vous ${when} :`
  const link = `${location.origin}/rendez-vous/${b.token}`
  return `https://wa.me/${b.phone.replace('+', '')}?text=${encodeURIComponent(`${text}\n${link}`)}`
}
