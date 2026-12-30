import * as m from 'framer-motion/m'
import { useState } from 'react'
import { Link, useOutletContext, useParams } from 'react-router'
import { appear, pageIn, pop, rise, stagger } from '../../lib/animations.ts'
import { api, type Booking, messageOf, type Salon, type Status, useApi } from '../../lib/api.ts'
import { Badge, ErrorNote, Loading } from '../../components/Feedback.tsx'
import { longDate, time } from '../../lib/format.ts'

const TITLES: Record<Status, string> = {
  pending: 'Votre demande est envoyée',
  confirmed: 'Votre rendez-vous est confirmé',
  refused: 'Le salon n’a pas pu accepter votre demande',
  cancelled: 'Ce rendez-vous est annulé',
  expired: 'Votre demande est restée sans réponse',
  done: 'Merci de votre visite',
  no_show: 'Rendez-vous manqué',
}

export default function BookingPage() {
  const { token } = useParams()
  const salon = useOutletContext<Salon>()
  const { data: b, error, reload } = useApi<Booking>(`/bookings/${token}`, 30_000)
  const [asking, setAsking] = useState(false)
  const [failure, setFailure] = useState('')

  if (!b) return <main className="page">{error ? <ErrorNote>{error.message}</ErrorNote> : <Loading />}</main>

  async function cancel() {
    setFailure('')
    try {
      await api(`/bookings/${token}/cancel`, 'POST')
    } catch (e) {
      setFailure(messageOf(e))
    }
    setAsking(false)
    reload()
  }

  return (
    <m.main className="page" {...pageIn}>
      <meta name="robots" content="noindex" />
      {/* Rejoué quand le salon répond pendant que la cliente regarde la page. */}
      <m.div key={b.status} className="status" {...pop}>
        <Badge status={b.status} />
        <h1>{TITLES[b.status]}</h1>
      </m.div>
      {b.status === 'pending' && (
        <p>Le salon vous répond avant {longDate(b.answerBefore)} à {time(b.answerBefore)}. Cette page se met à jour toute seule.</p>
      )}
      {b.reason && <p className="note">{b.reason}</p>}
      <m.dl className="ticket" variants={stagger(0.06, 0.15)} initial="hidden" animate="show">
        <m.div variants={rise}><dt>Coiffure</dt><dd>{[b.serviceName, ...b.options].join(', ')}</dd></m.div>
        <m.div variants={rise}><dt>Date</dt><dd>{longDate(b.start)}</dd></m.div>
        <m.div variants={rise}><dt>Heure</dt><dd>{time(b.start)}</dd></m.div>
        <m.div variants={rise}><dt>Au nom de</dt><dd>{b.name}</dd></m.div>
      </m.dl>
      <ErrorNote>{failure}</ErrorNote>
      {b.canCancel && !asking && <button className="quiet" onClick={() => setAsking(true)}>Annuler ce rendez-vous</button>}
      {b.canCancel && asking && (
        <m.div className="confirm" {...appear}>
          <p>Annuler ce rendez-vous ? Le salon ne vous attendra plus.</p>
          <button className="danger" onClick={cancel}>Oui, annuler</button>
          <button className="quiet" onClick={() => setAsking(false)}>Non, le garder</button>
        </m.div>
      )}
      {b.status === 'confirmed' && !b.canCancel && (
        <p className="fine">Pour annuler moins de {salon.cancelHours} h avant, appelez le salon{salon.phone && ` au ${salon.phone}`}.</p>
      )}
      <p className="fine">Gardez le lien de cette page : il permet de suivre et d’annuler votre rendez-vous.</p>
      <p><Link to="/">Voir les coiffures</Link></p>
    </m.main>
  )
}
