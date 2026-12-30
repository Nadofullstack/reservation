import * as m from 'framer-motion/m'
import { useState } from 'react'
import { Badge, ErrorNote } from '../../components/Feedback.tsx'
import { Field } from '../../components/Field.tsx'
import { appear, leave } from '../../lib/animations.ts'
import { type AdminBooking, api, ApiError, messageOf, type Status } from '../../lib/api.ts'
import { longDate, phoneText, time, whatsappLink } from '../../lib/format.ts'
import { Icon } from '../components/Icon.tsx'
import { MoveForm } from './MoveForm.tsx'
import type { Change } from './shared.ts'

/** onChange reçoit ce qu'il faut annoncer à la cliente, ou rien si la liste doit juste être relue. */
export function BookingCard({ b, onChange }: { b: AdminBooking; onChange: (change?: Change) => void }) {
  const [moving, setMoving] = useState(false)
  const [closing, setClosing] = useState<'refused' | 'cancelled' | null>(null)
  const [reason, setReason] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function change(status: Status) {
    setBusy(true)
    setError('')
    try {
      const booking = await api<AdminBooking>(`/admin/bookings/${b.id}/status`, 'POST', { status, reason })
      onChange(['confirmed', 'refused', 'cancelled'].includes(status) ? { booking, moved: false } : undefined)
    } catch (e) {
      setError(messageOf(e))
      if (e instanceof ApiError && e.code === 'STALE') onChange()
    }
    setBusy(false)
  }

  return (
    <m.li className="booking-card" {...appear} exit={leave}>
      <div className="visit">
      <div className="when"><b>{time(b.start)}</b><span>{longDate(b.start)}</span></div>
      <div className="what">
        <h3>{b.name}</h3>
        <p>{[b.serviceName, ...b.options].join(', ')}</p>
        <p className="contact">
          <a href={`tel:${b.phone}`}><Icon name="phone" />{phoneText(b.phone)}</a>
          <a href={whatsappLink(b)} target="_blank" rel="noreferrer"><Icon name="chat" />WhatsApp</a>
        </p>
        {b.message && <blockquote>{b.message}</blockquote>}
        {b.status === 'pending' && <p className="deadline">Répondre avant {longDate(b.answerBefore)} à {time(b.answerBefore)}</p>}
        {b.status !== 'pending' && b.status !== 'confirmed' && <p><Badge status={b.status} /> {b.reason}</p>}
        <ErrorNote>{error}</ErrorNote>
      </div>
        {moving ? <MoveForm b={b} onChange={onChange} onClose={() => setMoving(false)} /> : closing ? (
          <m.div className="confirm" {...appear}>
            <Field label="Motif, visible par la cliente (facultatif)">
              <input value={reason} maxLength={300} onChange={(e) => setReason(e.target.value)} />
            </Field>
            <button className="danger" disabled={busy} onClick={() => change(closing)}>
              {closing === 'refused' ? 'Refuser la demande' : 'Annuler le rendez-vous'}
            </button>
            <button className="quiet" onClick={() => setClosing(null)}>Retour</button>
          </m.div>
        ) : (
          <div className="actions">
            {b.status === 'pending' && <>
              <button className="button" disabled={busy} onClick={() => change('confirmed')}>Confirmer</button>
              <button className="quiet" disabled={busy} onClick={() => setClosing('refused')}>Refuser</button>
            </>}
            {b.status === 'confirmed' && b.started && <>
              <button className="button" disabled={busy} onClick={() => change('done')}>Terminé</button>
              <button className="quiet" disabled={busy} onClick={() => change('no_show')}>Absente</button>
            </>}
            {(b.status === 'pending' || b.status === 'confirmed') && <button className="quiet" disabled={busy} onClick={() => setMoving(true)}>Reporter</button>}
            {b.status === 'confirmed' && <button className="quiet" disabled={busy} onClick={() => setClosing('cancelled')}>Annuler</button>}
          </div>
        )}
      </div>
    </m.li>
  )
}
