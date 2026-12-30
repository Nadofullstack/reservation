import { AnimatePresence } from 'framer-motion'
import { useState } from 'react'
import type { AdminBooking } from '../../lib/api.ts'
import { longDate } from '../../lib/format.ts'
import { BookingCard } from './BookingCard.tsx'
import { Notify } from './Notify.tsx'
import type { Change } from './shared.ts'

/** Rendez-vous d'un même jour, sous une seule date. La liste reçue est déjà triée. */
function byDay(list: AdminBooking[]) {
  const days: { date: string; items: AdminBooking[] }[] = []
  for (const b of list) {
    const date = b.start.slice(0, 10)
    if (days.at(-1)?.date === date) days.at(-1)!.items.push(b)
    else days.push({ date, items: [b] })
  }
  return days
}

/** Liste de rendez-vous, groupés par jour si `grouped`. */
export function BookingList({ list, reload, grouped = false }: { list: AdminBooking[]; reload: () => void; grouped?: boolean }) {
  const [notify, setNotify] = useState<Change | null>(null)
  const cards = (items: AdminBooking[]) => (
    <AnimatePresence initial={false}>
      {items.map((b) => (
        <BookingCard key={b.id} b={b} onChange={(change) => { setNotify(change ?? null); reload() }} />
      ))}
    </AnimatePresence>
  )
  return (
    <>
      {notify && <Notify change={notify} onClose={() => setNotify(null)} />}
      {grouped
        ? byDay(list).map(({ date, items }) => (
          <section key={date} className="day-group">
            <h2>{longDate(date)}</h2>
            <ul>{cards(items)}</ul>
          </section>
        ))
        : <ul className="booking-list">{cards(list)}</ul>}
    </>
  )
}
