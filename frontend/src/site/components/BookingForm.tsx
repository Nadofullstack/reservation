import * as m from 'framer-motion/m'
import { type FormEvent, useState } from 'react'
import { useNavigate, useOutletContext } from 'react-router'
import { ErrorNote, Loading } from '../../components/Feedback.tsx'
import { Field } from '../../components/Field.tsx'
import { appear, rise, stagger } from '../../lib/animations.ts'
import { api, ApiError, type Booking, type DaySlots, messageOf, type Salon, type Service, useApi } from '../../lib/api.ts'
import { addDays, dayParts, longDate, time, todayIn } from '../../lib/format.ts'
import { savedContact, saveContact, saveToken } from '../../lib/saved.ts'

/** Choix des options, du jour et de l'heure, puis coordonnées de la cliente. */
export function BookingForm({ service }: { service: Service }) {
  const salon = useOutletContext<Salon>()
  const navigate = useNavigate()
  const [today] = useState(() => todayIn(salon.timeZone))
  const [contact, setContact] = useState(savedContact)
  const [optionIds, setOptionIds] = useState<number[]>([])
  const [offset, setOffset] = useState(0)
  const [pickedDate, setPickedDate] = useState('')
  const [slot, setSlot] = useState('')
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [sending, setSending] = useState(false)

  const from = addDays(today, offset)
  const days = useApi<DaySlots[]>(`/availability?from=${from}`)
  const day = days.data?.find((d) => d.date === pickedDate && d.slots.length > 0) ?? days.data?.find((d) => d.slots.length > 0)
  // Un créneau choisi qui n'est plus proposé est oublié.
  const start = day?.slots.includes(slot) ? `${day.date}T${slot}` : ''

  const toggle = (id: number) =>
    setOptionIds((ids) => (ids.includes(id) ? ids.filter((i) => i !== id) : [...ids, id].sort((a, b) => a - b)))

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (!start) return setError('Choisissez une date et une heure.')
    setSending(true)
    setError('')
    try {
      const booking = await api<Booking>('/bookings', 'POST', {
        serviceId: service.id, optionIds, start, ...contact, message,
      })
      saveToken(booking.token)
      saveContact(contact)
      navigate(`/rendez-vous/${booking.token}`)
    } catch (e) {
      if (e instanceof ApiError && e.code === 'SLOT_TAKEN') {
        setSlot('')
        days.reload()
      }
      setError(messageOf(e))
      setSending(false)
    }
  }

  return (
    <form className="booking" onSubmit={submit}>
      {service.options.length > 0 && (
        <fieldset>
          <legend>Options</legend>
          {service.options.map((o) => (
            <label key={o.id} className="option">
              <input type="checkbox" checked={optionIds.includes(o.id)} onChange={() => toggle(o.id)} />
              <span>{o.name}</span>
            </label>
          ))}
        </fieldset>
      )}

      <fieldset>
        <legend>Date et heure</legend>
        <div className="week-nav">
          <button type="button" className="quiet" disabled={offset === 0} onClick={() => setOffset(offset - 14)}>Avant</button>
          <span>À partir du {longDate(from)}</span>
          <button type="button" className="quiet" disabled={offset >= 364} onClick={() => setOffset(offset + 14)}>Après</button>
        </div>
        {days.error && !days.data && <ErrorNote>{days.error.message}</ErrorNote>}
        {!days.data && !days.error && <div className="days-loading"><Loading /></div>}
        {days.data && (
          <m.div className="days" key={from} {...appear}>
            {days.data.map((d) => {
              const p = dayParts(d.date)
              return (
                <button
                  key={d.date} type="button" disabled={d.slots.length === 0}
                  aria-pressed={d.date === day?.date} aria-label={longDate(d.date)}
                  onClick={() => { setPickedDate(d.date); setSlot('') }}
                >
                  <small>{p.weekday}</small><b>{p.day}</b><small>{p.month}</small>
                </button>
              )
            })}
          </m.div>
        )}
        {days.data && !day && <p className="note">Le salon ne prend pas de rendez-vous sur ces deux semaines. Regardez les dates suivantes.</p>}
        {day && (
          <m.div key={day.date} className="slots" role="group" aria-label={`Heures proposées le ${longDate(day.date)}`}
            variants={stagger(0.02)} initial="hidden" animate="show">
            {day.slots.map((s) => (
              <m.button key={s} type="button" aria-pressed={s === slot} variants={rise} whileTap={{ scale: 0.93 }}
                onClick={() => { setPickedDate(day.date); setSlot(s); setError('') }}>
                {s}
              </m.button>
            ))}
          </m.div>
        )}
      </fieldset>

      <fieldset>
        <legend>Vos coordonnées</legend>
        <Field label="Nom">
          <input required minLength={2} maxLength={80} autoComplete="name" value={contact.name}
            onChange={(e) => setContact({ ...contact, name: e.target.value })} />
        </Field>
        <Field label="Téléphone (WhatsApp si possible)" hint={`Hors de l’indicatif +${salon.countryCode}, commencez par + et l’indicatif du pays.`}>
          <input required type="tel" maxLength={30} autoComplete="tel" value={contact.phone}
            onChange={(e) => setContact({ ...contact, phone: e.target.value })} />
        </Field>
        <Field label="Message (facultatif)">
          <textarea rows={3} maxLength={500} value={message} onChange={(e) => setMessage(e.target.value)} />
        </Field>
      </fieldset>

      <div className="summary" aria-live="polite">
        {start
          ? <m.strong key={start} {...appear}>{longDate(start)} à {time(start)}</m.strong>
          : <span>Choisissez une date et une heure</span>}
      </div>
      <ErrorNote>{error}</ErrorNote>
      <m.button className="button" disabled={sending} whileTap={{ scale: 0.98 }}>{sending ? 'Envoi…' : 'Envoyer ma demande'}</m.button>
      <p className="fine">
        Le salon vous répond au plus tard {salon.confirmHours} h avant le rendez-vous. Votre nom et votre numéro
        servent uniquement à gérer votre réservation.
      </p>
    </form>
  )
}
