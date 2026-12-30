import { useState } from 'react'
import { ErrorNote, Loading } from '../../components/Feedback.tsx'
import { type AdminBooking, useApi } from '../../lib/api.ts'
import { Icon } from '../components/Icon.tsx'
import { PageHead } from '../components/PageHead.tsx'
import { BookingList } from './BookingList.tsx'
import { ManualBooking } from './ManualBooking.tsx'

/** Page « Rendez-vous » : confirmés à venir, ou historique. */
export default function SchedulePage() {
  const [scope, setScope] = useState<'upcoming' | 'past'>('upcoming')
  const [adding, setAdding] = useState(false)
  const { data, error, reload } = useApi<AdminBooking[]>(`/admin/bookings?scope=${scope}`)
  return (
    <>
      <PageHead title="Rendez-vous" text="Tous vos rendez-vous confirmés, jour par jour.">
        <button className="button" onClick={() => setAdding(true)}><Icon name="plus" />Ajouter un rendez-vous</button>
      </PageHead>
      {adding && <ManualBooking onClose={(saved) => { setAdding(false); if (saved) { setScope('upcoming'); reload() } }} />}
      <div className="switch" role="group" aria-label="Période">
        <button aria-pressed={scope === 'upcoming'} onClick={() => setScope('upcoming')}>Confirmés</button>
        <button aria-pressed={scope === 'past'} onClick={() => setScope('past')}>Historique</button>
      </div>
      {error && !data && <ErrorNote>{error.message}</ErrorNote>}
      {!data && !error && <Loading />}
      {data?.length === 0 && <p className="empty">{scope === 'upcoming' ? 'Aucun rendez-vous confirmé.' : 'L’historique est vide.'}</p>}
      {data && <BookingList key={scope} list={data} reload={reload} grouped />}
    </>
  )
}
