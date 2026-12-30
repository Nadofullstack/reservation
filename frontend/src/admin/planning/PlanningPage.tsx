import { type FormEvent, useState } from 'react'
import { api, type Closure, type Hours, messageOf, useApi } from '../../lib/api.ts'
import { ErrorNote, Loading } from '../../components/Feedback.tsx'
import { Field } from '../../components/Field.tsx'
import { clockToMin, longDate, minToClock, WEEK_ORDER, WEEKDAYS } from '../../lib/format.ts'
import { PageHead } from '../components/PageHead.tsx'

export default function Planning() {
  const { data, error, reload } = useApi<{ hours: Hours[]; closures: Closure[] }>('/admin/planning')
  if (!data) return error ? <ErrorNote>{error.message}</ErrorNote> : <Loading />
  return (
    <>
      <PageHead title="Horaires" text="Les jours et les heures où les clientes peuvent demander un rendez-vous." />
      <div className="planning">
        <HoursForm initial={data.hours} />
        <Closures list={data.closures} reload={reload} />
      </div>
    </>
  )
}

function HoursForm({ initial }: { initial: Hours[] }) {
  const [hours, setHours] = useState(initial)
  const [error, setError] = useState('')
  const [saved, setSaved] = useState(false)
  const set = (weekday: number, patch: Partial<Hours>) => {
    setSaved(false)
    setHours(hours.map((h) => (h.weekday === weekday ? { ...h, ...patch } : h)))
  }
  async function save(event: FormEvent) {
    event.preventDefault()
    setError('')
    try {
      await api('/admin/hours', 'PUT', hours)
      setSaved(true)
    } catch (e) {
      setError(messageOf(e))
    }
  }
  return (
    <form className="panel" onSubmit={save}>
      <h2>Semaine type</h2>
      {WEEK_ORDER.map((d) => hours[d]).map((h) => {
        const day = WEEKDAYS[h.weekday]
        return (
          <div key={h.weekday} className={`hours-row ${h.isOpen ? '' : 'off'}`}>
            <label className="option">
              <input type="checkbox" className="toggle" checked={h.isOpen} onChange={(e) => set(h.weekday, { isOpen: e.target.checked })} />
              <span>{day}</span>
            </label>
            {h.isOpen ? <>
              <input type="time" required aria-label={`${day}, ouverture`} value={minToClock(h.openMin)}
                onChange={(e) => e.target.value && set(h.weekday, { openMin: clockToMin(e.target.value) })} />
              <span>à</span>
              <input type="time" required aria-label={`${day}, fermeture`} value={minToClock(h.closeMin)}
                onChange={(e) => e.target.value && set(h.weekday, { closeMin: clockToMin(e.target.value) })} />
            </> : <span className="closed-text">Fermé</span>}
          </div>
        )
      })}
      <ErrorNote>{error}</ErrorNote>
      <div className="actions"><button className="button">Enregistrer</button>{saved && <span role="status">Horaires enregistrés</span>}</div>
    </form>
  )
}

function Closures({ list, reload }: { list: Closure[]; reload: () => void }) {
  const [form, setForm] = useState({ startDate: '', endDate: '', reason: '' })
  const [error, setError] = useState('')
  async function run(action: () => Promise<unknown>) {
    setError('')
    try {
      await action()
      reload()
    } catch (e) {
      setError(messageOf(e))
    }
  }
  return (
    <section className="panel">
      <h2>Congés et fermetures</h2>
      <p className="fine">Ces jours ne sont plus proposés aux clientes. Les rendez-vous déjà confirmés restent à annuler vous-même.</p>
      {list.length > 0 && <ul className="rows">
        {list.map((c) => (
          <li key={c.id} className="row">
            <span>
              <strong>{longDate(c.startDate)}{c.endDate !== c.startDate && ` au ${longDate(c.endDate)}`}</strong>{c.reason}
            </span>
            <button className="quiet" onClick={() => run(() => api(`/admin/closures/${c.id}`, 'DELETE'))}>Retirer</button>
          </li>
        ))}
      </ul>}
      <h3>Ajouter une fermeture</h3>
      <form onSubmit={(e: FormEvent) => {
        e.preventDefault()
        void run(async () => {
          await api('/admin/closures', 'POST', { ...form, endDate: form.endDate || form.startDate })
          setForm({ startDate: '', endDate: '', reason: '' })
        })
      }}>
        <div className="pair">
          <Field label="Du"><input type="date" required value={form.startDate} onChange={(e) => setForm({ ...form, startDate: e.target.value })} /></Field>
          <Field label="Au (inclus)"><input type="date" min={form.startDate} value={form.endDate} onChange={(e) => setForm({ ...form, endDate: e.target.value })} /></Field>
        </div>
        <Field label="Motif (facultatif)"><input maxLength={120} value={form.reason} onChange={(e) => setForm({ ...form, reason: e.target.value })} /></Field>
        <ErrorNote>{error}</ErrorNote>
        <button className="button soft">Ajouter la fermeture</button>
      </form>
    </section>
  )
}
