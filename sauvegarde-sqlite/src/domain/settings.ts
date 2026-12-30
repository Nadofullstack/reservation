import type { DatabaseSync } from 'node:sqlite'
import { z } from 'zod'

const isTimeZone = (tz: string) => {
  try {
    new Intl.DateTimeFormat('fr', { timeZone: tz })
    return true
  } catch {
    return false
  }
}

export const settingsSchema = z.object({
  salonName: z.string().trim().min(1, 'Indiquez le nom du salon').max(80).default('Salon de tresses'),
  phone: z.string().trim().max(30).default(''),
  address: z.string().trim().max(200).default(''),
  /** Heures minimum entre la demande et le rendez-vous. */
  leadHours: z.int().min(0).max(336).default(24),
  /** L'admin doit répondre au plus tard ce nombre d'heures avant le rendez-vous. */
  confirmHours: z.int().min(0).max(336).default(12),
  /** Un rendez-vous confirmé s'annule en ligne jusqu'à ce nombre d'heures avant. */
  cancelHours: z.int().min(0).max(336).default(24),
  windowDays: z.int().min(1).max(365).default(90),
  countryCode: z.string().regex(/^[1-9]\d{0,2}$/, 'Indicatif invalide (exemple : 229)').default('229'),
  timeZone: z.string().refine(isTimeZone, 'Fuseau horaire inconnu').default('Africa/Porto-Novo'),
}).refine((s) => s.confirmHours <= s.leadHours, {
  message: 'Le délai de réponse doit être inférieur ou égal au délai de réservation',
})

export type Settings = z.infer<typeof settingsSchema>

export function getSettings(db: DatabaseSync): Settings {
  const row = db.prepare('SELECT json FROM settings WHERE id = 1').get() as { json: string } | undefined
  return settingsSchema.parse(row ? JSON.parse(row.json) : {})
}

export function saveSettings(db: DatabaseSync, settings: Settings) {
  db.prepare('INSERT OR REPLACE INTO settings (id, json) VALUES (1, ?)').run(JSON.stringify(settings))
}
