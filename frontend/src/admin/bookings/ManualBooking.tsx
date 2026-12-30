import { type FormEvent, useState } from 'react'
import { ErrorNote } from '../../components/Feedback.tsx'
import { Field } from '../../components/Field.tsx'
import { api, messageOf, type Service, useApi } from '../../lib/api.ts'
import { Modal } from '../components/Modal.tsx'
import { needsForce } from './shared.ts'

/** Rendez-vous pris par téléphone : confirmé tout de suite. */
export function ManualBooking({ onClose }: { onClose: (saved: boolean) => void }) {
  const { data: services } = useApi<Service[]>('/admin/services')
  const [form, setForm] = useState({ serviceId: '', date: '', clock: '', name: '', phone: '' })
  const [optionIds, setOptionIds] = useState<number[]>([])
  const [error, setError] = useState('')
  const [canForce, setCanForce] = useState(false)
  const service = services?.find((s) => s.id === Number(form.serviceId))
  const set = (patch: Partial<typeof form>) => { setForm({ ...form, ...patch }); setCanForce(false); setError('') }

  async function save(force: boolean) {
    setError('')
    try {
      await api('/admin/bookings', 'POST', {
        serviceId: Number(form.serviceId), optionIds, start: `${form.date}T${form.clock}`,
        name: form.name, phone: form.phone, force,
      })
      onClose(true)
    } catch (e) {
      setCanForce(needsForce(e))
      setError(messageOf(e))
    }
  }

  return (
    <Modal title="Rendez-vous pris par téléphone" onRequestClose={() => onClose(false)} onClose={() => onClose(false)}>
    <form onSubmit={(e: FormEvent) => { e.preventDefault(); void save(false) }}>
      <div className="modal-body">
      <div className="grid">
        <Field label="Coiffure">
          <select required value={form.serviceId} onChange={(e) => { set({ serviceId: e.target.value }); setOptionIds([]) }}>
            <option value="" disabled>Choisir…</option>
            {services?.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
        </Field>
        <Field label="Date"><input type="date" required value={form.date} onChange={(e) => set({ date: e.target.value })} /></Field>
        <Field label="Heure"><input type="time" required value={form.clock} onChange={(e) => set({ clock: e.target.value })} /></Field>
        <Field label="Nom de la cliente"><input required minLength={2} maxLength={80} value={form.name} onChange={(e) => set({ name: e.target.value })} /></Field>
        <Field label="Téléphone"><input type="tel" required maxLength={30} value={form.phone} onChange={(e) => set({ phone: e.target.value })} /></Field>
      </div>
      {service?.options.map((o) => (
        <label key={o.id} className="option">
          <input type="checkbox" checked={optionIds.includes(o.id)}
            onChange={(e) => setOptionIds(e.target.checked ? [...optionIds, o.id] : optionIds.filter((i) => i !== o.id))} />
          <span>{o.name}</span>
        </label>
      ))}
      </div>
      <footer>
      <ErrorNote>{error}</ErrorNote>
      <div className="modal-actions">
        {canForce
          ? <button type="button" className="danger" onClick={() => save(true)}>Ajouter quand même</button>
          : <button className="button">Enregistrer</button>}
      </div>
      </footer>
    </form>
    </Modal>
  )
}
