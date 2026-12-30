import { useReducedMotion } from 'framer-motion'
import * as m from 'framer-motion/m'
import { useEffect } from 'react'
import { Link, useLocation, useOutletContext } from 'react-router'
import { ease, rise, stagger } from '../../lib/animations.ts'
import { type Salon, type Service, useApi } from '../../lib/api.ts'
import { Cover } from '../../components/Cover.tsx'
import { ErrorNote, Loading } from '../../components/Feedback.tsx'
import { HangingBraids } from '../../components/Braids.tsx'
import { Decorations } from '../../components/Decorations.tsx'

const CardLink = m.create(Link)
const photosOf = (s: Service) => s.media.filter((x) => x.kind === 'image').map((x) => x.url)

/** La plus belle photo de deux coiffures, ou deux photos de la même s'il n'y en a qu'une. */
function heroPhotos(services: Service[]) {
  const covers = services.flatMap((s) => photosOf(s).slice(0, 1))
  const others = services.flatMap((s) => photosOf(s).slice(1))
  return [covers[0], covers[1] ?? others.at(-1)].filter(Boolean)
}

export default function Home() {
  const { theme, phone, confirmHours } = useOutletContext<Salon>()
  const { data: services, error } = useApi<Service[]>('/services')
  // Lien « Choisir ma coiffure » du bas de page, depuis n'importe quelle page.
  const { hash, key } = useLocation()
  useEffect(() => {
    if (hash === '#coiffures') document.getElementById('coiffures')?.scrollIntoView()
  }, [hash, key])
  const photos = theme.bannerUrl ? [theme.bannerUrl] : heroPhotos(services ?? [])
  return (
    <main className="home">
      <section className="hero">
        <Decorations kind={theme.decoration} />
        <m.div className="hero-text" variants={stagger(0.1, 0.1)} initial="hidden" animate="show">
          <m.h1 variants={rise}>{theme.welcome || 'Réservez votre prochaine coiffure'}</m.h1>
          <m.p variants={rise}>Choisissez votre modèle, le jour et l’heure. Le salon vous confirme, et vous payez sur place.</m.p>
          <m.div className="hero-actions" variants={rise}>
            <m.a className="button" href="#coiffures" whileTap={{ scale: 0.96 }}>Choisir ma coiffure</m.a>
            {phone && <a href={`tel:${phone.replace(/[^\d+]/g, '')}`}>Appeler le salon</a>}
          </m.div>
        </m.div>
        <HeroPhotos key={photos.join()} photos={photos} waiting={!services && !error && !theme.bannerUrl} />
      </section>

      <section className="band" id="coiffures">
        <h2>Nos coiffures</h2>
        {error && !services && <ErrorNote>{error.message}</ErrorNote>}
        {!services && !error && <Loading />}
        {services?.length === 0 && <p className="note">Les coiffures arrivent bientôt. Revenez nous voir !</p>}
        {services?.length === 1 && <Single service={services[0]} used={photos} />}
        {services && services.length > 1 && (
          <ul className={`looks ${services.length === 2 ? 'two' : services.length === 4 ? 'four' : ''}`}>
            {services.map((s, i) => (
              <m.li key={s.id} variants={rise} initial="hidden" whileInView="show"
                viewport={{ once: true, amount: 0.15 }} transition={{ delay: (i % 3) * 0.07 }}>
                <CardLink to={`/coiffures/${s.id}`} className="look" whileTap={{ scale: 0.98 }}>
                  <span className="look-photo"><Cover media={s.media} alt="" /></span>
                  <h3>{s.name}</h3>
                  <span className="look-more">Voir et réserver</span>
                </CardLink>
              </m.li>
            ))}
          </ul>
        )}
      </section>

      <section className="band steps-band">
        <h2>Comment réserver</h2>
        <ol className="steps">
          <li><h3>Choisissez votre coiffure</h3><p>Regardez les photos et les vidéos, puis ouvrez le modèle qui vous plaît.</p></li>
          <li><h3>Choisissez le jour et l’heure</h3><p>Laissez votre nom et votre numéro. Pas besoin de créer un compte.</p></li>
          <li><h3>Le salon vous répond</h3><p>Vous avez une réponse au plus tard {`${confirmHours}\u00a0h`} avant le rendez-vous.</p></li>
        </ol>
      </section>
    </main>
  )
}

/** La grande photo se dévoile, puis la petite la rejoint. Sans photo, les tresses dessinées prennent la place. */
function HeroPhotos({ photos, waiting }: { photos: string[]; waiting: boolean }) {
  const calm = useReducedMotion()
  if (photos.length === 0) return <div className="hero-photos empty">{!waiting && <HangingBraids />}</div>
  return (
    <div className={`hero-photos ${photos.length > 1 ? 'pair' : ''}`}>
      <m.img className="main" src={photos[0]} alt="" initial={calm ? false : { opacity: 0, scale: 1.04 }}
        animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.8, ease }} />
      {photos[1] && (
        <m.img className="second" src={photos[1]} alt="" initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.7, delay: 0.35, ease }} />
      )}
    </div>
  )
}

/** Tant que le salon n'a qu'une coiffure, elle prend toute la largeur au lieu de flotter seule dans une grille. */
function Single({ service, used }: { service: Service; used: string[] }) {
  const photos = photosOf(service)
  const fresh = photos.filter((url) => !used.includes(url))
  const shown = (fresh.length > 0 ? fresh : photos).slice(0, 2)
  return (
    <m.article className="single" variants={rise} initial="hidden" whileInView="show" viewport={{ once: true, amount: 0.15 }}>
      <div className="single-photos">
        {shown.length > 0
          ? shown.map((url, i) => <img key={url} src={url} alt={`${service.name}, photo ${i + 1}`} loading="lazy" />)
          : <Cover media={service.media} alt={service.name} />}
      </div>
      <div>
        <h3>{service.name}</h3>
        {service.description && <p>{service.description}</p>}
        <Link to={`/coiffures/${service.id}`} className="button">Voir et réserver</Link>
      </div>
    </m.article>
  )
}
