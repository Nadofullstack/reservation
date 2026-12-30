import { Link } from 'react-router'
import type { Hours, Salon } from '../lib/api.ts'
import { clockText, todayIn, WEEK_ORDER, WEEKDAYS } from '../lib/format.ts'

/** Regroupe les jours qui se suivent avec les mêmes horaires : « Mardi – Samedi, 8 h – 19 h ». */
function groupHours(hours: Hours[]) {
  const groups: { days: number[]; text: string }[] = []
  for (const weekday of WEEK_ORDER) {
    const h = hours.find((x) => x.weekday === weekday)!
    const text = h.isOpen ? `${clockText(h.openMin)} – ${clockText(h.closeMin)}` : 'Fermé'
    const last = groups.at(-1)
    if (last?.text === text) last.days.push(weekday)
    else groups.push({ days: [weekday], text })
  }
  return groups
}

export function Footer({ salon }: { salon: Salon }) {
  const date = todayIn(salon.timeZone)
  const today = new Date(`${date}T00:00Z`).getUTCDay()
  return (
    <footer className="site-footer">
      <div className="footer-main">
        <div className="footer-intro">
          <h2>{salon.name}</h2>
          <p>Prenez rendez-vous en ligne, sans créer de compte.</p>
          <Link to="/#coiffures" className="button accent">Choisir ma coiffure</Link>
        </div>
        {(salon.address || salon.phone) && (
          <div>
            <h3>Nous trouver</h3>
            {salon.address && (
              <p>
                {salon.address}<br />
                <a href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${salon.name} ${salon.address}`)}`} target="_blank" rel="noreferrer">Voir sur la carte</a>
              </p>
            )}
            {salon.phone && <p><a className="footer-phone" href={`tel:${salon.phone.replace(/[^\d+]/g, '')}`}>{salon.phone}</a></p>}
          </div>
        )}
        <div>
          <h3>Horaires</h3>
          <dl className="hours">
            {groupHours(salon.hours).map(({ days, text }) => (
              <div key={days[0]} className={days.includes(today) ? 'today' : undefined}>
                <dt>{days.length === 1 ? WEEKDAYS[days[0]] : `${WEEKDAYS[days[0]]} – ${WEEKDAYS[days.at(-1)!].toLowerCase()}`}</dt>
                <dd>{text}</dd>
              </div>
            ))}
          </dl>
        </div>
      </div>
      <div className="footer-end">
        <span>© {date.slice(0, 4)} {salon.name}</span>
        <Link to="/mes-rendez-vous">Mes rendez-vous</Link>
      </div>
    </footer>
  )
}
