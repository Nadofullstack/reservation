import * as m from 'framer-motion/m'
import { useState } from 'react'
import { ErrorNote } from '../../components/Feedback.tsx'
import { Field } from '../../components/Field.tsx'
import { appear } from '../../lib/animations.ts'
import { type AdminBooking, api, ApiError, messageOf } from '../../lib/api.ts'
import { type Change, needsForce } from './shared.ts'

/** Choisir une nouvelle date et une nouvelle heure pour un rendez-vous. */
export function MoveForm({ b, onChange, onClose }: { b: AdminBooking; onChange: (change?: Change) => void; onClose: () => void }) {
  const [form, setForm] = useState({ date: b.start.slice(0, 10), clock: b.start.slice(11) })
  const [error, setError] = useState('')
  const [canForce, setCanForce] = useState(false)
  const set = (patch: Partial<typeof form>) => { setForm({ ...form, ...patch }); setCanForce(false); setError('') }
  async function save(force: boolean) {
    setError('')
    try {
      const booking = await api<AdminBooking>(`/admin/bookings/${b.id}/reschedule`, 'POST', { start: `${form.date}T${form.clock}`, force })
      onClose()
      onChange({ booking, moved: true })
    } catch (e) {
      setCanForce(needsForce(e))
      setError(messageOf(e))
      if (e instanceof ApiError && e.code === 'STALE') onChange()
    }
  }
  return (
    <m.form className="confirm" {...appear} onSubmit={(e) => { e.preventDefault(); void save(false) }}>
      <div className="grid">
        <Field label="Nouvelle date"><input type="date" required value={form.date} onChange={(e) => set({ date: e.target.value })} /></Field>
        <Field label="Nouvelle heure"><input type="time" required value={form.clock} onChange={(e) => set({ clock: e.target.value })} /></Field>
      </div>
      {b.status === 'pending' && <p className="fine">Reporter cette demande la confirme à la nouvelle date.</p>}
      <ErrorNote>{error}</ErrorNote>
      {canForce
        ? <button type="button" className="danger" onClick={() => save(true)}>Reporter quand même</button>
        : <button className="button">Reporter</button>}
      <button type="button" className="quiet" onClick={onClose}>Retour</button>
    </m.form>
  )
}
