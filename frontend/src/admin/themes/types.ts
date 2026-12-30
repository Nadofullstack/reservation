import type { Theme } from '../../lib/theme.ts'
import { longDate } from '../../lib/format.ts'

export type Period = { startDate: string; endDate: string }

/** Un thème tel que l'espace admin le reçoit. */
export type AdminTheme = Theme & {
  id: number; name: string; isDefault: boolean; isActive: boolean
  startDate: string | null; endDate: string | null; suggestion: Period | null
}

/** Phrase courte qui dit quand le thème est affiché. */
export const periodText = (t: AdminTheme) => {
  if (t.isActive) return t.isDefault ? 'Affiché en ce moment' : `Affiché jusqu’au ${longDate(t.endDate!)} inclus`
  if (t.startDate) return `Prévu du ${longDate(t.startDate)} au ${longDate(t.endDate!)}`
  return t.isDefault ? 'Revient après chaque fête' : 'Non planifié'
}
