import { Link } from 'react-router'

export default function NotFound() {
  return (
    <main className="page">
      <h1>Page introuvable</h1>
      <p><Link to="/">Voir les coiffures</Link></p>
    </main>
  )
}
