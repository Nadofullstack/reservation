import { useState } from 'react'
import { ErrorNote } from '../../components/Feedback.tsx'
import { Field } from '../../components/Field.tsx'
import { api, messageOf } from '../../lib/api.ts'
import { type AdminTheme, type Period, periodText } from './types.ts'

/** Dates d'affichage d'un thème de fête. */
export function PeriodForm({ theme, onChange }: { theme: AdminTheme; onChange: () => void }) {
  const [form, setForm] = useState<Period>({
    startDate: theme.startDate ?? theme.suggestion?.startDate ?? '', endDate: theme.endDate ?? theme.suggestion?.endDate ?? '',
  })
  const [error, setError] = useState('')
  async function run(method: 'PUT' | 'DELETE') {
    setError('')
    try {
      await api(`/admin/themes/${theme.id}/period`, method, method === 'PUT' ? form : undefined)
      onChange()
    } catch (e) {
      setError(messageOf(e))
    }
  }
  return (
    <form className="panel" onSubmit={(e) => { e.preventDefault(); void run('PUT') }}>
      <h2>Période d’affichage</h2>
      <p className={theme.isActive ? 'live' : 'fine'}>{periodText(theme)}</p>
      <div className="grid">
        <Field label="Du"><input type="date" required value={form.startDate} onChange={(e) => setForm({ ...form, startDate: e.target.value })} /></Field>
        <Field label="Au (inclus)"><input type="date" required min={form.startDate} value={form.endDate} onChange={(e) => setForm({ ...form, endDate: e.target.value })} /></Field>
      </div>
      <p className="fine">Pour l’afficher tout de suite, commencez aujourd’hui. Le thème par défaut revient tout seul le lendemain de la fin.</p>
      <ErrorNote>{error}</ErrorNote>
      <div className="actions">
        <button className="button">{theme.startDate ? 'Changer les dates' : 'Planifier'}</button>
        {theme.startDate && <button type="button" className="quiet" onClick={() => run('DELETE')}>{theme.isActive ? 'Arrêter maintenant' : 'Retirer du calendrier'}</button>}
      </div>
    </form>
  )
}
