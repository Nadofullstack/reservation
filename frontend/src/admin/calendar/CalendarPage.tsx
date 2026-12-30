import { type CSSProperties, useState } from 'react'
import { type AdminBooking, type Closure, type Hours, useApi } from '../../lib/api.ts'
import { Badge, ErrorNote, Loading } from '../../components/Feedback.tsx'
import { addDays, format, longDate, time } from '../../lib/format.ts'
import { BookingCard } from '../bookings/BookingCard.tsx'
import { Notify } from '../bookings/Notify.tsx'
import type { Change } from '../bookings/shared.ts'
import { minuteOfDay, placeDay, weekdayOf } from './layout.ts'
import { Icon } from '../components/Icon.tsx'
import { Modal } from '../components/Modal.tsx'

type View = 'day' | 'week' | 'month'
type Data = { now: string; hours: Hours[]; closures: Closure[]; bookings: AdminBooking[] }

const VIEWS: Record<View, string> = { day: 'Jour', week: 'Semaine', month: 'Mois' }
const HOUR_PX = 62
const monday = (date: string) => addDays(date, -((weekdayOf(date) + 6) % 7))

function rangeOf(view: View, date: string): { from: string; days: number } {
  if (view === 'day') return { from: date, days: 1 }
  if (view === 'week') return { from: monday(date), days: 7 }
  const first = `${date.slice(0, 7)}-01`
  const from = monday(first)
  const nextMonth = `${addDays(first, 31).slice(0, 7)}-01`
  let days = 28
  while (addDays(from, days) < nextMonth) days += 7
  return { from, days }
}

function step(view: View, date: string, direction: 1 | -1) {
  if (view !== 'month') return addDays(date, direction * (view === 'day' ? 1 : 7))
  const first = `${date.slice(0, 7)}-01`
  return `${addDays(first, direction === 1 ? 31 : -1).slice(0, 7)}-01`
}

function titleOf(view: View, date: string) {
  if (view === 'day') return `${longDate(date)} ${date.slice(0, 4)}`
  if (view === 'month') return format(date, { month: 'long', year: 'numeric' })
  return `Semaine du ${format(monday(date), { day: 'numeric', month: 'long', year: 'numeric' })}`
}

const closureOn = (closures: Closure[], date: string) => closures.find((c) => c.startDate <= date && date <= c.endDate)

export default function Calendar() {
  // Date de l'appareil au départ ; « aujourd'hui » vient ensuite de l'heure du salon.
  const [date, setDate] = useState(() => new Intl.DateTimeFormat('en-CA').format(new Date()))
  const [view, setView] = useState<View>(() => (window.innerWidth < 760 ? 'day' : 'week'))
  const [openId, setOpenId] = useState<number | null>(null)
  const [notify, setNotify] = useState<Change | null>(null)
  const { from, days } = rangeOf(view, date)
  const { data, error, reload } = useApi<Data>(`/admin/calendar?from=${from}&days=${days}`, 60_000)
  const opened = data?.bookings.find((b) => b.id === openId)
  const dates = Array.from({ length: days }, (_, i) => addDays(from, i))
  const showDay = (d: string) => { setDate(d); setView('day') }

  return (
    <>
      <div className="cal-bar">
        <h1 aria-live="polite">{titleOf(view, date)}</h1>
        <button aria-label="Avant" onClick={() => setDate(step(view, date, -1))}><Icon name="before" /></button>
        <button onClick={() => data && setDate(data.now.slice(0, 10))}>Aujourd’hui</button>
        <button aria-label="Après" onClick={() => setDate(step(view, date, 1))}><Icon name="after" /></button>
        <div className="switch" role="group" aria-label="Affichage">
          {Object.entries(VIEWS).map(([id, label]) => (
            <button key={id} aria-pressed={view === id} onClick={() => setView(id as View)}>{label}</button>
          ))}
        </div>
      </div>
      {notify && <Notify change={notify} onClose={() => setNotify(null)} />}
      {error && !data && <ErrorNote>{error.message}</ErrorNote>}
      {!data && !error && <Loading />}
      {data && (view === 'month'
        ? <Month data={data} dates={dates} month={date.slice(0, 7)} onDay={showDay} />
        : <TimeGrid data={data} dates={dates} onDay={showDay} onOpen={setOpenId} />)}
      <div className="legend"><Badge status="pending" /><Badge status="confirmed" /><Badge status="done" /><Badge status="no_show" /></div>
      {opened && (
        <Details
          booking={opened} onClose={() => setOpenId(null)}
          onChange={(change) => { setOpenId(null); setNotify(change ?? null); reload() }}
        />
      )}
    </>
  )
}

type GridProps = { data: Data; dates: string[]; onDay: (date: string) => void; onOpen: (id: number) => void }

function TimeGrid({ data, dates, onDay, onOpen }: GridProps) {
  const columns = dates.map((date) => ({ date, placed: placeDay(data.bookings, date) }))
  const placed = columns.flatMap((c) => c.placed)
  const open = data.hours.filter((h) => h.isOpen)
  // La grille couvre les heures d'ouverture, élargies si un rendez-vous en sort.
  const first = Math.floor(Math.min(...open.map((h) => h.openMin), ...placed.map((p) => p.top), 9 * 60) / 60)
  const last = Math.ceil(Math.max(...open.map((h) => h.closeMin), ...placed.map((p) => p.bottom), 17 * 60) / 60)
  const y = (minute: number) => ((minute - first * 60) / 60) * HOUR_PX
  const height = (last - first) * HOUR_PX
  const today = data.now.slice(0, 10)
  const now = minuteOfDay(data.now, today)

  return (
    <div className="cal-scroll">
      <div className={`cal-grid ${dates.length > 1 ? 'week' : ''}`} style={{ '--days': dates.length, '--hour': `${HOUR_PX}px` } as CSSProperties}>
        <span className="cal-head" />
        {dates.map((d) => {
          const closure = closureOn(data.closures, d)
          const note = closure ? closure.reason || 'Congé' : data.hours[weekdayOf(d)].isOpen ? '' : 'Fermé'
          return (
            <button key={d} className={`cal-head ${d === today ? 'today' : ''}`} onClick={() => onDay(d)} aria-label={`Voir le ${longDate(d)}`}>
              {format(d, { weekday: 'short', day: 'numeric' })}<small>{note}</small>
            </button>
          )
        })}
        <div className="cal-hours" style={{ height }} aria-hidden="true">
          {Array.from({ length: last - first }, (_, i) => <span key={i} style={{ top: i * HOUR_PX }}>{first + i} h</span>)}
        </div>
        {columns.map(({ date, placed: items }) => {
          const hours = data.hours[weekdayOf(date)]
          return (
            <div key={date} className="cal-day" style={{ height }}>
              {hours.isOpen && !closureOn(data.closures, date) && (
                <div className="cal-open" style={{ top: y(hours.openMin), height: y(hours.closeMin) - y(hours.openMin), backgroundPositionY: -y(hours.openMin) % HOUR_PX }} />
              )}
              {date === today && now >= first * 60 && now <= last * 60 && <div className="cal-now" style={{ top: y(now) }} />}
              {items.map(({ booking: b, top, bottom, lane, lanes }) => (
                <button
                  key={b.id} className={`cal-event ${b.status}`} onClick={() => onOpen(b.id)}
                  aria-label={`${b.name}, ${b.serviceName}, ${longDate(b.start)} à ${time(b.start)}`}
                  style={{ top: y(top), height: y(bottom) - y(top), left: `${(lane / lanes) * 100}%`, width: `${100 / lanes}%` }}
                >
                  <strong>{b.name}</strong><span>{time(b.start)}</span><span>{b.serviceName}</span>
                </button>
              ))}
            </div>
          )
        })}
      </div>
    </div>
  )
}

function Month({ data, dates, month, onDay }: { data: Data; dates: string[]; month: string; onDay: (date: string) => void }) {
  const today = data.now.slice(0, 10)
  return (
    <div className="cal-month">
      {dates.slice(0, 7).map((d) => <span key={d}>{format(d, { weekday: 'short' })}</span>)}
      {dates.map((d) => {
        const list = data.bookings.filter((b) => b.start.slice(0, 10) === d)
        const closed = !data.hours[weekdayOf(d)].isOpen || closureOn(data.closures, d)
        const classes = [d.startsWith(month) ? '' : 'outside', closed ? 'closed' : '', d === today ? 'today' : ''].join(' ')
        return (
          <button key={d} className={classes} onClick={() => onDay(d)} aria-label={`${longDate(d)}, ${list.length} rendez-vous`}>
            <b>{Number(d.slice(8))}</b>
            {list.slice(0, 2).map((b) => <em key={b.id} className={b.status}>{b.start.slice(11)} {b.name}</em>)}
            {list.length > 2 && <small>+ {list.length - 2}</small>}
          </button>
        )
      })}
    </div>
  )
}

type DetailsProps = { booking: AdminBooking; onClose: () => void; onChange: (change?: Change) => void }

function Details({ booking, onClose, onChange }: DetailsProps) {
  return (
    <Modal title="Rendez-vous" onRequestClose={onClose} onClose={onClose}>
      <div className="modal-body"><ul><BookingCard b={booking} onChange={onChange} /></ul></div>
    </Modal>
  )
}
