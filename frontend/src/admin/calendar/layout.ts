import type { AdminBooking } from '../../lib/api.ts'

const toMin = (wall: string) => Date.parse(`${wall.length === 10 ? `${wall}T00:00` : wall}:00Z`) / 60_000
export const weekdayOf = (date: string) => new Date(`${date}T00:00Z`).getUTCDay()

/** Les rendez-vous n'ont pas de durée : chacun est dessiné sur une heure, pour rester lisible. */
const BLOCK_MIN = 60

export type Placed = { booking: AdminBooking; top: number; bottom: number; lane: number; lanes: number }

/** Minutes depuis minuit, le jour donné. */
export const minuteOfDay = (wall: string, date: string) => toMin(wall) - toMin(date)

/**
 * Place les rendez-vous d'un jour côte à côte quand ils se chevauchent :
 * chaque groupe qui se chevauche partage la largeur en autant de colonnes que nécessaire.
 */
export function placeDay(bookings: AdminBooking[], date: string): Placed[] {
  const items = bookings
    .filter((booking) => booking.start.slice(0, 10) === date)
    .map((booking) => {
      const top = minuteOfDay(booking.start, date)
      return { booking, lane: 0, lanes: 1, top, bottom: Math.min(1440, top + BLOCK_MIN) }
    })
    .sort((a, b) => a.top - b.top)

  let group: Placed[] = []
  let laneEnds: number[] = []
  const closeGroup = () => {
    for (const p of group) p.lanes = laneEnds.length
    group = []
    laneEnds = []
  }
  for (const item of items) {
    if (laneEnds.every((end) => end <= item.top)) closeGroup()
    const free = laneEnds.findIndex((end) => end <= item.top)
    item.lane = free === -1 ? laneEnds.length : free
    laneEnds[item.lane] = item.bottom
    group.push(item)
  }
  closeGroup()
  return items
}
