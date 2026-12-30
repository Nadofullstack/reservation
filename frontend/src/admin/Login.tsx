import * as m from 'framer-motion/m'
import { type FormEvent, useRef, useState } from 'react'
import { Link } from 'react-router'
import { rise, stagger } from '../lib/animations.ts'
import { api, messageOf, type Salon, useApi } from '../lib/api.ts'
import { ErrorNote } from '../components/Feedback.tsx'
import { Field } from '../components/Field.tsx'
import { HangingBraids } from '../components/Braids.tsx'
import { Icon } from './components/Icon.tsx'

export default function Login({ onDone }: { onDone: () => void }) {
  const { data: salon } = useApi<Salon>('/salon')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [visible, setVisible] = useState(false)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const passwordRef = useRef<HTMLInputElement>(null)

  async function submit(event: FormEvent) {
    event.preventDefault()
    setBusy(true)
    setError('')
    try {
      await api('/admin/login', 'POST', { email, password })
      onDone()
    } catch (e) {
      setError(messageOf(e))
      setBusy(false)
      passwordRef.current?.select()
    }
  }

  return (
    <div className="login">
      <title>Connexion – Espace du salon</title>
      <meta name="robots" content="noindex" />
      <div className="login-side">
        <HangingBraids />
        {salon && <m.p className="login-name" variants={rise} initial="hidden" animate="show">{salon.name}</m.p>}
      </div>
      <main className="login-main">
        <m.div className="login-box" variants={stagger(0.07, 0.15)} initial="hidden" animate="show">
          <m.h1 variants={rise}>Espace du salon</m.h1>
          <m.p className="login-intro" variants={rise}>Connectez-vous pour gérer vos rendez-vous et vos coiffures.</m.p>
          <form onSubmit={submit}>
            <m.div variants={rise}>
              <Field label="E-mail">
                <input type="email" required autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} />
              </Field>
            </m.div>
            <m.div className="password" variants={rise}>
              <Field label="Mot de passe">
                <input ref={passwordRef} type={visible ? 'text' : 'password'} required autoComplete="current-password"
                  value={password} onChange={(e) => setPassword(e.target.value)} />
              </Field>
              <button type="button" className="quiet" aria-label={visible ? 'Masquer la saisie' : 'Afficher la saisie'}
                onClick={() => setVisible(!visible)}><Icon name={visible ? 'hide' : 'show'} /></button>
            </m.div>
            <ErrorNote>{error}</ErrorNote>
            <m.button className="button" variants={rise} whileTap={{ scale: 0.98 }} disabled={busy}>
              {busy ? 'Connexion…' : 'Se connecter'}
            </m.button>
          </form>
          <m.p className="login-back" variants={rise}><Link to="/">Retour au site</Link></m.p>
        </m.div>
      </main>
    </div>
  )
}
