import { z } from 'zod'
import { DECORATIONS, TEXT_FONTS, TITLE_FONTS } from '../domain/theme-presets.ts'
import { parseMin } from './time.ts'

const wallTime = (length: 10 | 16, message: string) =>
  z.string().length(length, message).transform((text, ctx) => {
    const min = parseMin(text)
    if (min === null) ctx.addIssue({ code: 'custom', message })
    return min ?? 0
  })

export const id = z.coerce.number().int().positive()

export const availabilityQuery = z.object({
  from: wallTime(10, 'Date invalide'),
})

export const bookingBody = z.object({
  serviceId: z.int().positive(),
  optionIds: z.array(z.int().positive()).max(30).default([]),
  start: wallTime(16, 'Choisissez une date et une heure'),
  name: z.string().trim().min(2, 'Indiquez votre nom').max(80, 'Nom trop long'),
  phone: z.string().trim().min(6, 'Indiquez votre numéro de téléphone').max(30, 'Numéro de téléphone invalide'),
  message: z.string().trim().max(500, 'Message trop long (500 caractères maximum)').default(''),
  force: z.boolean().default(false),
})

export const statusBody = z.object({
  status: z.enum(['confirmed', 'refused', 'cancelled', 'done', 'no_show']),
  reason: z.string().trim().max(300, 'Motif trop long').default(''),
})

export const rescheduleBody = z.object({
  start: wallTime(16, 'Choisissez une date et une heure'),
  force: z.boolean().default(false),
})

export const remindedBody = z.object({ reminded: z.boolean() })

export const calendarQuery = z.object({
  from: wallTime(10, 'Date invalide'),
  days: z.coerce.number().int().min(1).max(42),
})

export const serviceBody = z.object({
  name: z.string().trim().min(2, 'Indiquez le nom de la coiffure').max(80, 'Nom trop long'),
  description: z.string().trim().max(1000, 'Description trop longue').default(''),
  active: z.boolean(),
  options: z.array(z.object({
    id: z.int().positive().optional(),
    name: z.string().trim().min(1, "Indiquez le nom de l'option").max(80, "Nom d'option trop long"),
  })).max(30, '30 options maximum'),
})

export const hoursBody = z.array(z.object({
  weekday: z.int().min(0).max(6),
  isOpen: z.boolean(),
  openMin: z.int().min(0).max(1440),
  closeMin: z.int().min(0).max(1440),
}).refine((h) => !h.isOpen || h.openMin < h.closeMin, "L'heure de fermeture doit être après l'ouverture"))
  .refine((all) => all.length === 7 && new Set(all.map((h) => h.weekday)).size === 7, 'Horaires incomplets')

export const closureBody = z.object({
  startDate: z.iso.date('Date invalide'),
  endDate: z.iso.date('Date invalide'),
  reason: z.string().trim().max(120, 'Motif trop long').default(''),
}).refine((c) => c.startDate <= c.endDate, 'La date de fin doit être après la date de début')

// Seules des couleurs #rrggbb sont acceptées : rien d'autre ne peut entrer dans le style des pages.
const color = z.string().regex(/^#[0-9a-f]{6}$/i, 'Couleur invalide')
export const themeBody = z.object({
  name: z.string().trim().min(1, 'Indiquez le nom du thème').max(60, 'Nom trop long'),
  colors: z.object({ primary: color, secondary: color, background: color, text: color, button: color }),
  titleFont: z.enum(TITLE_FONTS),
  textFont: z.enum(TEXT_FONTS),
  decoration: z.enum(DECORATIONS),
  welcome: z.string().trim().max(60, "Message d'accueil trop long (60 caractères maximum)"),
  announcement: z.string().trim().max(140, 'Annonce trop longue (140 caractères maximum)'),
})

export const periodBody = z.object({
  startDate: z.iso.date('Choisissez une date de début'),
  endDate: z.iso.date('Choisissez une date de fin'),
}).refine((p) => p.startDate <= p.endDate, 'La date de fin doit être après la date de début')

export const imageSlot = z.enum(['logo', 'banner'])

export const loginBody = z.object({ email: z.string().max(200), password: z.string().max(200) })

export const passwordBody = z.object({
  current: z.string().max(200),
  next: z.string().min(12, 'Le mot de passe doit contenir au moins 12 caractères').max(200, 'Mot de passe trop long'),
})
