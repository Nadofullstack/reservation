import { ApiError, type AdminBooking } from '../../lib/api.ts'

/** Le créneau tombe sur une fermeture : l'admin peut passer outre. */
export const needsForce = (e: unknown) => e instanceof ApiError && e.code === 'CLOSED'

/** Ce qu'il faut annoncer à la cliente après une action. */
export type Change = { booking: AdminBooking; moved: boolean }
