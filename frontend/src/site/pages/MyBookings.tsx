import * as m from 'framer-motion/m'
import { useState } from 'react'
import { Link } from 'react-router'
import { appear, pageIn } from '../../lib/animations.ts'
import { type Booking, useApi } from '../../lib/api.ts'
import { Badge } from '../../components/Feedback.tsx'
import { longDate, time } from '../../lib/format.ts'
import { savedTokens } from '../../lib/saved.ts'

function Item({ token }: { token: string }) {
  const { data: b } = useApi<Booking>(`/bookings/${token}`)
  if (!b) return null
  return (
    <m.li {...appear}>
      <Link to={`/rendez-vous/${token}`} className="row">
        <span><strong>{b.serviceName}</strong>{longDate(b.start)} à {time(b.start)}</span>
        <Badge status={b.status} />
      </Link>
    </m.li>
  )
}

export default function MyBookings() {
  const [tokens] = useState(savedTokens)
  return (
    <m.main className="page" {...pageIn}>
      <h1>Mes rendez-vous</h1>
      {tokens.length === 0
        ? <p>Vous n’avez pas encore réservé depuis cet appareil. <Link to="/">Voir les coiffures</Link></p>
        : <><ul className="rows">{tokens.map((t) => <Item key={t} token={t} />)}</ul>
          <p className="fine">Seuls les rendez-vous pris depuis cet appareil apparaissent ici.</p></>}
    </m.main>
  )
}
