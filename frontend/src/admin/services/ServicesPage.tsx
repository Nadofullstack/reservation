import { useState } from 'react'
import { type Service, useApi } from '../../lib/api.ts'
import { Cover } from '../../components/Cover.tsx'
import { ErrorNote, Loading } from '../../components/Feedback.tsx'
import ServiceEditor from './ServiceEditor.tsx'
import { Icon } from '../components/Icon.tsx'
import { PageHead } from '../components/PageHead.tsx'

function mediaText({ media }: Service) {
  const videos = media.filter((x) => x.kind === 'video').length
  const photos = media.length - videos
  return [photos && `${photos} photo${photos > 1 ? 's' : ''}`, videos && `${videos} vidéo${videos > 1 ? 's' : ''}`].filter(Boolean).join(', ') || 'Pas de photo'
}

export default function Services() {
  const { data, error, reload } = useApi<Service[]>('/admin/services')
  const [editing, setEditing] = useState<Service | 'new' | null>(null)
  return (
    <>
      <PageHead title="Coiffures" text="Ce que les clientes voient et réservent sur le site. Cliquez sur une coiffure pour la modifier.">
        <button className="button" onClick={() => setEditing('new')}><Icon name="plus" />Ajouter une coiffure</button>
      </PageHead>
      {error && !data && <ErrorNote>{error.message}</ErrorNote>}
      {!data && !error && <Loading />}
      {data?.length === 0 && <p className="empty">Ajoutez votre première coiffure : elle apparaîtra aussitôt sur le site.</p>}
      <ul className="style-list">
        {data?.map((s) => (
          <li key={s.id}>
            <button className={`card ${s.active ? '' : 'off'}`} onClick={() => setEditing(s)}>
              <Cover media={s.media} alt="" />
              <h3>{s.name}</h3>
              <p>{mediaText(s)}<span className={`pill ${s.active ? 'on' : ''}`}>{s.active ? 'Visible' : 'Masquée'}</span></p>
            </button>
          </li>
        ))}
      </ul>
      {editing && (
        <ServiceEditor service={editing === 'new' ? null : editing} onClose={() => { setEditing(null); reload() }} />
      )}
    </>
  )
}
