import { type FormEvent, useState } from 'react'
import { api, messageOf, type Settings, useApi } from '../../lib/api.ts'
import { ErrorNote, Loading } from '../../components/Feedback.tsx'
import { Field } from '../../components/Field.tsx'
import { PageHead } from '../components/PageHead.tsx'

const TIME_ZONES = [
  ['Africa/Porto-Novo', 'Bénin'],
]

export default function SettingsPage({ onSaved }: { onSaved: () => void }) {
  const { data, error } = useApi<Settings>('/admin/settings')
  if (!data) return error ? <ErrorNote>{error.message}</ErrorNote> : <Loading />
  return (
    <>
      <PageHead title="Réglages" text="Les informations du salon et les règles de réservation." />
      <SettingsForm initial={data} onSaved={onSaved} />
      <PasswordForm />
    </>
  )
}

type NumberKey = 'leadHours' | 'confirmHours' | 'cancelHours' | 'windowDays'
const NUMBERS: { key: NumberKey; label: string; hint: string; min: number; max: number }[] = [
  { key: 'leadHours', label: 'Réservation au plus tard (heures avant)', hint: 'Une cliente ne peut pas demander plus tard', min: 0, max: 336 },
  { key: 'confirmHours', label: 'Votre réponse au plus tard (heures avant)', hint: 'Sans réponse, la demande expire', min: 0, max: 336 },
  { key: 'cancelHours', label: 'Annulation en ligne au plus tard (heures avant)', hint: 'Ensuite, la cliente doit vous appeler', min: 0, max: 336 },
  { key: 'windowDays', label: 'Réservation possible sur (jours)', hint: '90 jours, soit environ 3 mois', min: 1, max: 365 },
]

function SettingsForm({ initial, onSaved }: { initial: Settings; onSaved: () => void }) {
  const [form, setForm] = useState(initial)
  const [error, setError] = useState('')
  const [saved, setSaved] = useState(false)
  const set = (patch: Partial<Settings>) => { setSaved(false); setForm({ ...form, ...patch }) }
  async function save(event: FormEvent) {
    event.preventDefault()
    setError('')
    try {
      await api('/admin/settings', 'PUT', form)
      setSaved(true)
      onSaved()
    } catch (e) {
      setError(messageOf(e))
    }
  }
  return (
    <form className="panel settings" onSubmit={save}>
      <div className="settings-intro"><h2>Le salon</h2><p>Ces informations s’affichent en bas de toutes les pages du site.</p></div>
      <div className="grid">
        <Field label="Nom du salon"><input required maxLength={80} value={form.salonName} onChange={(e) => set({ salonName: e.target.value })} /></Field>
        <Field label="Téléphone affiché"><input type="tel" maxLength={30} value={form.phone} onChange={(e) => set({ phone: e.target.value })} /></Field>
        <Field label="Adresse"><input maxLength={200} value={form.address} onChange={(e) => set({ address: e.target.value })} /></Field>
        <Field label="Indicatif du pays" hint="Pour le Bénin : 229. Pas votre numéro de téléphone.">
          {/* Si le navigateur y met un numéro entier (+229 01…), on ne garde que l’indicatif. */}
          <input required inputMode="numeric" autoComplete="off" pattern="[1-9][0-9]{0,2}" value={form.countryCode}
            onChange={(e) => set({ countryCode: e.target.value.replace(/\D/g, '').slice(0, 3) })} />
        </Field>
        <Field label="Heure locale">
          <select value={form.timeZone} onChange={(e) => set({ timeZone: e.target.value })}>
            {!TIME_ZONES.some(([tz]) => tz === form.timeZone) && <option>{form.timeZone}</option>}
            {TIME_ZONES.map(([tz, label]) => <option key={tz} value={tz}>{label}</option>)}
          </select>
        </Field>
      </div>
      <div className="settings-intro"><h2>Les réservations</h2><p>Les délais à respecter, pour vous et pour les clientes.</p></div>
      <div className="grid">
        {NUMBERS.map((n) => (
          <Field key={n.key} label={n.label} hint={n.hint}>
            <input type="number" required min={n.min} max={n.max} value={Number.isNaN(form[n.key]) ? '' : form[n.key]}
              onChange={(e) => set({ [n.key]: e.target.valueAsNumber })} />
          </Field>
        ))}
      </div>
      <div className="settings-end">
        <ErrorNote>{error}</ErrorNote>
        <div className="actions"><button className="button">Enregistrer</button>{saved && <span role="status">Réglages enregistrés</span>}</div>
      </div>
    </form>
  )
}

function PasswordForm() {
  const [form, setForm] = useState({ current: '', next: '' })
  const [error, setError] = useState('')
  const [saved, setSaved] = useState(false)
  async function save(event: FormEvent) {
    event.preventDefault()
    setError('')
    setSaved(false)
    try {
      await api('/admin/password', 'POST', form)
      setForm({ current: '', next: '' })
      setSaved(true)
    } catch (e) {
      setError(messageOf(e))
    }
  }
  return (
    <form className="panel settings" onSubmit={save}>
      <div className="settings-intro"><h2>Mot de passe</h2><p>Celui qui ouvre cet espace. Ne le donnez à personne.</p></div>
      <div className="grid">
        <Field label="Mot de passe actuel"><input type="password" required autoComplete="current-password" value={form.current} onChange={(e) => setForm({ ...form, current: e.target.value })} /></Field>
        <Field label="Nouveau mot de passe" hint="12 caractères minimum"><input type="password" required minLength={12} maxLength={200} autoComplete="new-password" value={form.next} onChange={(e) => setForm({ ...form, next: e.target.value })} /></Field>
      </div>
      <div className="settings-end">
        <ErrorNote>{error}</ErrorNote>
        <div className="actions"><button className="button soft">Changer le mot de passe</button>{saved && <span role="status">Mot de passe changé</span>}</div>
      </div>
    </form>
  )
}
