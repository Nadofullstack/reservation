import { Link, NavLink, Outlet } from 'react-router'
import { ErrorNote, Loading } from '../components/Feedback.tsx'
import { type Salon, useApi } from '../lib/api.ts'
import { themeStyle } from '../lib/theme.ts'
import { Footer } from './Footer.tsx'
import { Splash } from './Splash.tsx'
import { usePreviewTheme } from './usePreviewTheme.ts'

const SALON_REFRESH_MS = 30_000

/** Cadre commun des pages publiques : annonce, en-tête, page, bas de page. */
export default function SiteLayout() {
  // Nom, horaires, thème… : les changements de l'admin apparaissent sans recharger la page.
  const { data, error, reload } = useApi<Salon>('/salon', SALON_REFRESH_MS)
  const preview = usePreviewTheme()
  const salon = data && preview ? { ...data, theme: preview } : data
  return (
    <>
      <Splash theme={salon?.theme} />
      {salon ? <Site salon={salon} /> : (
        <main className="page">
          {error ? <><ErrorNote>{error.message}</ErrorNote><button onClick={reload}>Réessayer</button></> : <Loading />}
        </main>
      )}
    </>
  )
}

function Site({ salon }: { salon: Salon }) {
  return (
    <div className="site" style={themeStyle(salon.theme)}>
      <title>{salon.name}</title>
      <meta name="theme-color" content={salon.theme.colors.primary} />
      <meta name="description" content={`${salon.name} : choisissez votre coiffure et réservez votre rendez-vous en ligne.`} />
      {salon.theme.announcement && <p className="announcement">{salon.theme.announcement}</p>}
      <header className="site-header">
        <Link to="/" className="brand">
          {salon.theme.logoUrl ? <img src={salon.theme.logoUrl} alt={salon.name} /> : salon.name}
        </Link>
        <nav aria-label="Menu principal">
          <NavLink to="/mes-rendez-vous">Mes rendez-vous</NavLink>
        </nav>
      </header>
      <Outlet context={salon} />
      <Footer salon={salon} />
    </div>
  )
}
