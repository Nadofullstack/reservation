import * as m from 'framer-motion/m'
import { Link, useParams } from 'react-router'
import { Cover } from '../../components/Cover.tsx'
import { ErrorNote, Loading } from '../../components/Feedback.tsx'
import { pageIn } from '../../lib/animations.ts'
import { type Service, useApi } from '../../lib/api.ts'
import { BookingForm } from '../components/BookingForm.tsx'
import { Gallery } from '../components/Gallery.tsx'

/** Page d'une coiffure : photos et vidéos, description, formulaire de réservation. */
export default function ServicePage() {
  const { id } = useParams()
  const { data: service, error } = useApi<Service>(`/services/${id}`)
  if (!service) {
    return (
      <main className="page">
        {error ? <><ErrorNote>{error.message}</ErrorNote><Link to="/">Voir les autres coiffures</Link></> : <Loading />}
      </main>
    )
  }
  return (
    <m.main className="page wide service" {...pageIn}>
      <title>{`${service.name} – réservation`}</title>
      {service.media.length > 0
        ? <Gallery media={service.media} name={service.name} />
        : <div className="gallery"><Cover media={[]} alt="" /></div>}
      <div>
        <h1>{service.name}</h1>
        {service.description && <p className="description">{service.description}</p>}
        <BookingForm key={service.id} service={service} />
      </div>
    </m.main>
  )
}
