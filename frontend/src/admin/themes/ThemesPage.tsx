import { useState } from 'react'
import { ErrorNote, Loading } from '../../components/Feedback.tsx'
import { api, messageOf, useApi } from '../../lib/api.ts'
import { themeStyle } from '../../lib/theme.ts'
import { Icon } from '../components/Icon.tsx'
import { PageHead } from '../components/PageHead.tsx'
import { ThemeEditor } from './ThemeEditor.tsx'
import { type AdminTheme, periodText } from './types.ts'

/** Page « Thèmes » : la liste, ou l'éditeur du thème choisi. */
export default function Themes() {
  const { data, error, reload } = useApi<AdminTheme[]>('/admin/themes')
  const [editingId, setEditingId] = useState<number | null>(null)
  const [failure, setFailure] = useState('')
  const editing = data?.find((t) => t.id === editingId)

  if (!data) return error ? <ErrorNote>{error.message}</ErrorNote> : <Loading />
  if (editing) {
    return (
      <ThemeEditor
        key={editing.id} theme={editing} defaultLogo={data.find((t) => t.isDefault)?.logoUrl ?? null}
        onChange={reload} onClose={() => { setEditingId(null); reload() }}
      />
    )
  }

  async function duplicate(id: number) {
    setFailure('')
    try {
      const copy = await api<AdminTheme>(`/admin/themes/${id}/duplicate`, 'POST')
      setEditingId(copy.id)
      reload()
    } catch (e) {
      setFailure(messageOf(e))
    }
  }

  return (
    <>
      <PageHead title="Thèmes" text="Les couleurs et l’ambiance du site, selon la saison et les fêtes.">
        <button className="button" onClick={() => duplicate(data.find((t) => t.isDefault)!.id)}><Icon name="plus" />Créer un thème</button>
      </PageHead>
      <ErrorNote>{failure}</ErrorNote>
      <ul className="theme-list">
        {data.map((t) => (
          <li key={t.id} className="panel">
            <div className="mini" aria-hidden="true" style={themeStyle(t)}>
              <i /><b>{t.welcome || 'Votre prochaine coiffure'}</b><span>Choisir</span><i />
            </div>
            <h2>{t.name}</h2>
            <p><span className={`pill ${t.isActive ? 'on' : t.startDate ? 'soon' : ''}`}>{periodText(t)}</span></p>
            <div className="actions">
              <button className="button soft" onClick={() => setEditingId(t.id)}>{t.isDefault ? 'Modifier' : 'Modifier et planifier'}</button>
              <button className="quiet" onClick={() => duplicate(t.id)}>Dupliquer</button>
            </div>
          </li>
        ))}
      </ul>
    </>
  )
}
