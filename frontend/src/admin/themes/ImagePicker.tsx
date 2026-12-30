import { type ChangeEvent, useState } from 'react'
import { ErrorNote } from '../../components/Feedback.tsx'
import { api, messageOf } from '../../lib/api.ts'
import { shrink } from '../lib/image.ts'
import type { AdminTheme } from './types.ts'

type PickerProps = { theme: AdminTheme; slot: 'logo' | 'banner'; label: string; hint: string; onChange: () => void }

/** Ajouter, remplacer ou retirer le logo ou l’image d’accueil. */
export function ImagePicker({ theme, slot, label, hint, onChange }: PickerProps) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const current = slot === 'logo' ? theme.logoUrl : theme.bannerUrl
  async function run(action: () => Promise<unknown>) {
    setBusy(true)
    setError('')
    try {
      await action()
      onChange()
    } catch (e) {
      setError(messageOf(e))
    }
    setBusy(false)
  }
  function pick(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    void run(async () => {
      const body = new FormData()
      body.append('file', slot === 'logo' ? await shrink(file, 480, true) : await shrink(file, 2000), 'image')
      await api(`/admin/themes/${theme.id}/${slot}`, 'POST', body)
    })
  }
  return (
    <div className="picker">
      <strong>{label}</strong>
      {current ? <img src={current} alt={`${label} actuel`} /> : <span className="fine">{hint}</span>}
      <div className="actions">
        <label className={`button upload ${busy ? 'busy' : ''}`}>
          {busy ? 'Envoi…' : current ? 'Remplacer' : 'Choisir une image'}
          <input type="file" accept="image/*" aria-label={label} disabled={busy} onChange={pick} />
        </label>
        {current && <button type="button" className="quiet" disabled={busy} onClick={() => run(() => api(`/admin/themes/${theme.id}/${slot}`, 'DELETE'))}>Retirer</button>}
      </div>
      <ErrorNote>{error}</ErrorNote>
    </div>
  )
}
