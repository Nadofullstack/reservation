import * as m from 'framer-motion/m'
import { appear } from '../../lib/animations.ts'
import { longDate, time, whatsappLink } from '../../lib/format.ts'
import type { Change } from './shared.ts'

/** Après une réponse, propose de prévenir la cliente en un geste. */
export function Notify({ change: { booking, moved }, onClose }: { change: Change; onClose: () => void }) {
  const result = moved ? `reporté au ${longDate(booking.start)} à ${time(booking.start)}`
    : booking.status === 'confirmed' ? 'confirmé' : booking.status === 'refused' ? 'refusé' : 'annulé'
  return (
    <m.div className="note success" role="status" {...appear}>
      <p>Rendez-vous de {booking.name} : {result}.</p>
      <a className="button" href={whatsappLink(booking, moved ? 'moved' : 'status')} target="_blank" rel="noreferrer" onClick={onClose}>Prévenir sur WhatsApp</a>
      <button className="quiet" onClick={onClose}>Fermer</button>
    </m.div>
  )
}
