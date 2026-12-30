import * as m from 'framer-motion/m'
import { useState } from 'react'
import { ErrorNote } from '../../components/Feedback.tsx'
import { pop } from '../../lib/animations.ts'
import { type AdminBooking, api, messageOf } from '../../lib/api.ts'
import { longDate, time, whatsappLink } from '../../lib/format.ts'
import { Icon } from '../components/Icon.tsx'

/** Une ligne « rappel » : un clic ouvre WhatsApp et coche le rappel comme envoyé. */
export function Reminder({ b, reload }: { b: AdminBooking; reload: () => void }) {
  const [error, setError] = useState('')
  function mark(reminded: boolean) {
    setError('')
    api(`/admin/bookings/${b.id}/reminded`, 'POST', { reminded })
      .catch((e) => setError(messageOf(e)))
      .finally(reload)
  }
  return (
    <li>
      <div className="row reminder">
        <span><strong>{b.name}</strong>{longDate(b.start)} à {time(b.start)}, {b.serviceName}</span>
        {b.reminded ? (
          <span className="actions">
            <m.span className="live" {...pop}>Rappel envoyé</m.span>
            <button className="quiet" onClick={() => mark(false)}>Pas envoyé ?</button>
          </span>
        ) : (
          <a className="button soft" href={whatsappLink(b, 'reminder')} target="_blank" rel="noreferrer" onClick={() => mark(true)}>
            <Icon name="chat" />Rappeler sur WhatsApp
          </a>
        )}
      </div>
      <ErrorNote>{error}</ErrorNote>
    </li>
  )
}
