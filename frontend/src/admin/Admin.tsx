import * as m from 'framer-motion/m'
import { useEffect, useState } from 'react'
import { Link, NavLink, Route, Routes, useLocation } from 'react-router'
import { pageIn, pop } from '../lib/animations.ts'
import { api, messageOf, type Salon, useApi } from '../lib/api.ts'
import { ErrorNote, Loading } from '../components/Feedback.tsx'
import SchedulePage from './bookings/SchedulePage.tsx'
import { type Todo, TodoPage } from './bookings/TodoPage.tsx'
import Calendar from './calendar/CalendarPage.tsx'
import Login from './Login.tsx'
import Planning from './planning/PlanningPage.tsx'
import Services from './services/ServicesPage.tsx'
import SettingsPage from './settings/SettingsPage.tsx'
import Themes from './themes/ThemesPage.tsx'
import { Icon, type IconName } from './components/Icon.tsx'

const LINKS: { to: string; label: string; icon: IconName }[] = [
  { to: '/admin', label: 'À faire', icon: 'todo' },
  { to: '/admin/calendrier', label: 'Calendrier', icon: 'calendar' },
  { to: '/admin/rendez-vous', label: 'Rendez-vous', icon: 'bookings' },
  { to: '/admin/coiffures', label: 'Coiffures', icon: 'styles' },
  { to: '/admin/horaires', label: 'Horaires', icon: 'clock' },
  { to: '/admin/themes', label: 'Thèmes', icon: 'theme' },
  { to: '/admin/reglages', label: 'Réglages', icon: 'settings' },
]

export default function Admin() {
  const { pathname } = useLocation()
  const salon = useApi<Salon>('/salon')
  const [menuOpen, setMenuOpen] = useState(false)
  const [failure, setFailure] = useState('')
  useEffect(() => {
    if (!menuOpen) return
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setMenuOpen(false) }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [menuOpen])
  // Cette liste sert aussi à savoir si la session est encore valide.
  const todo = useApi<Todo>('/admin/todo', 30_000)
  if (todo.error?.code === 'LOGIN') return <Login onDone={todo.reload} />
  if (!todo.data) {
    return <main className="page">{todo.error ? <ErrorNote>{todo.error.message}</ErrorNote> : <Loading />}</main>
  }
  const count = todo.data.pending.length + todo.data.reminders.filter((b) => !b.reminded).length
  return (
    <div className="admin">
      <title>{count ? `(${count}) Espace du salon` : 'Espace du salon'}</title>
      <meta name="robots" content="noindex" />
      <header className="topbar">
        <button className="quiet" aria-label={menuOpen ? 'Fermer le menu' : 'Ouvrir le menu'} aria-expanded={menuOpen} onClick={() => setMenuOpen(!menuOpen)}>
          <Icon name={menuOpen ? 'close' : 'menu'} />
        </button>
        <strong>{salon.data?.name}</strong>
        {count > 0 && <span className="count" aria-label={`${count} à faire`}>{count}</span>}
      </header>
      {menuOpen && <div className="veil" onClick={() => setMenuOpen(false)} />}
      <aside className={`sidebar ${menuOpen ? 'open' : ''}`}>
        <p className="sidebar-name">{salon.data?.name}</p>
        <nav aria-label="Espace du salon">
          {LINKS.map((l) => (
            <NavLink key={l.to} to={l.to} end={l.to === '/admin'} onClick={() => setMenuOpen(false)}>
              <Icon name={l.icon} />{l.label}
              {l.to === '/admin' && count > 0 && <m.b key={count} className="count" {...pop}>{count}</m.b>}
            </NavLink>
          ))}
        </nav>
        <div className="sidebar-end">
          <ErrorNote>{failure}</ErrorNote>
          <Link to="/"><Icon name="site" />Voir le site</Link>
          <button onClick={() => { api('/admin/logout', 'POST').then(todo.reload, (e) => setFailure(messageOf(e))) }}>
            <Icon name="logout" />Se déconnecter
          </button>
        </div>
      </aside>
      <m.main key={pathname} className="admin-main" {...pageIn}>
        <Routes>
          <Route index element={<TodoPage todo={todo.data} reload={todo.reload} />} />
          <Route path="calendrier" element={<Calendar />} />
          <Route path="rendez-vous" element={<SchedulePage />} />
          <Route path="coiffures" element={<Services />} />
          <Route path="horaires" element={<Planning />} />
          <Route path="themes" element={<Themes />} />
          <Route path="reglages" element={<SettingsPage onSaved={salon.reload} />} />
          <Route path="*" element={<p>Page introuvable</p>} />
        </Routes>
      </m.main>
    </div>
  )
}
