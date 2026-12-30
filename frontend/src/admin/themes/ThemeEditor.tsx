import { type FormEvent, useEffect, useState } from 'react'
import { ErrorNote } from '../../components/Feedback.tsx'
import { Field } from '../../components/Field.tsx'
import { api, messageOf } from '../../lib/api.ts'
import {
  type Colors, type Decoration, DECORATIONS, type Look, readabilityWarnings, TEXT_FONTS, TITLE_FONTS,
} from '../../lib/theme.ts'
import { Icon } from '../components/Icon.tsx'
import { PageHead } from '../components/PageHead.tsx'
import { ImagePicker } from './ImagePicker.tsx'
import { PeriodForm } from './PeriodForm.tsx'
import { ThemePreview } from './ThemePreview.tsx'
import type { AdminTheme } from './types.ts'

const COLORS: { key: keyof Colors; label: string; hint: string }[] = [
  { key: 'primary', label: 'Principale', hint: 'Accueil et bas de page' },
  { key: 'secondary', label: 'Secondaire', hint: 'Annonce et décorations' },
  { key: 'button', label: 'Boutons', hint: 'Boutons et liens' },
  { key: 'background', label: 'Fond', hint: 'Fond des pages' },
  { key: 'text', label: 'Texte', hint: 'Texte des pages' },
]

type EditorProps = { theme: AdminTheme; defaultLogo: string | null; onChange: () => void; onClose: () => void }

/** Couleurs, polices, textes, images et dates d’un thème, avec l’aperçu à côté. */
export function ThemeEditor({ theme, defaultLogo, onChange, onClose }: EditorProps) {
  const [name, setName] = useState(theme.name)
  const [look, setLook] = useState<Look>(() => ({
    colors: theme.colors, titleFont: theme.titleFont, textFont: theme.textFont,
    decoration: theme.decoration, welcome: theme.welcome, announcement: theme.announcement,
  }))
  const [error, setError] = useState('')
  const [saved, setSaved] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const set = (patch: Partial<Look>) => { setSaved(false); setLook({ ...look, ...patch }) }
  const warnings = readabilityWarnings(look)
  useEffect(() => { window.scrollTo({ top: 0, behavior: 'instant' }) }, [])

  async function save(event: FormEvent) {
    event.preventDefault()
    setError('')
    try {
      await api(`/admin/themes/${theme.id}`, 'PUT', { name, ...look })
      setSaved(true)
      onChange()
    } catch (e) {
      setError(messageOf(e))
    }
  }
  async function remove() {
    try {
      await api(`/admin/themes/${theme.id}`, 'DELETE')
      onClose()
    } catch (e) {
      setError(messageOf(e))
    }
  }

  return (
    <>
      <button className="quiet back" onClick={onClose}><Icon name="before" />Retour aux thèmes</button>
      <PageHead title={theme.name} text="Changez, regardez l’aperçu, puis enregistrez." />
      <div className="theme-editor">
        <div>
          {!theme.isDefault && <PeriodForm theme={theme} onChange={onChange} />}
          <form className="panel" onSubmit={save}>
            <h2>Apparence</h2>
            <Field label="Nom du thème"><input required maxLength={60} value={name} onChange={(e) => { setSaved(false); setName(e.target.value) }} /></Field>
            <div className="colors">
              {COLORS.map((c) => (
                <Field key={c.key} label={c.label} hint={c.hint}>
                  <input type="color" value={look.colors[c.key]} onChange={(e) => set({ colors: { ...look.colors, [c.key]: e.target.value } })} />
                </Field>
              ))}
            </div>
            {warnings.length > 0 && <div className="note warning" role="status">{warnings.map((w) => <p key={w}>{w}</p>)}</div>}
            <div className="grid">
              <Field label="Police des titres">
                <select value={look.titleFont} onChange={(e) => set({ titleFont: e.target.value })}>
                  {Object.entries(TITLE_FONTS).map(([id, f]) => <option key={id} value={id}>{f.label}</option>)}
                </select>
              </Field>
              <Field label="Police du texte">
                <select value={look.textFont} onChange={(e) => set({ textFont: e.target.value })}>
                  {Object.entries(TEXT_FONTS).map(([id, f]) => <option key={id} value={id}>{f.label}</option>)}
                </select>
              </Field>
              <Field label="Décorations">
                <select value={look.decoration} onChange={(e) => set({ decoration: e.target.value as Decoration })}>
                  {Object.entries(DECORATIONS).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
                </select>
              </Field>
            </div>
            <Field label="Message d’accueil" hint="Grand titre de l’accueil. Vide : le titre habituel.">
              <input maxLength={60} value={look.welcome} onChange={(e) => set({ welcome: e.target.value })} />
            </Field>
            <Field label="Annonce ou offre" hint="Bandeau en haut de toutes les pages. Vide : pas de bandeau.">
              <input maxLength={140} value={look.announcement} onChange={(e) => set({ announcement: e.target.value })} />
            </Field>
            <ErrorNote>{error}</ErrorNote>
            <div className="actions">
              <button className="button">Enregistrer</button>
              {saved && <span role="status">Thème enregistré</span>}
              {!theme.isDefault && !deleting && <button type="button" className="quiet" onClick={() => setDeleting(true)}>Supprimer</button>}
            </div>
            {deleting && (
              <div className="confirm">
                <p>Supprimer définitivement ce thème ?</p>
                <button type="button" className="danger" onClick={remove}>Oui, supprimer</button>
                <button type="button" className="quiet" onClick={() => setDeleting(false)}>Non, le garder</button>
              </div>
            )}
          </form>
          <section className="panel">
            <h2>Images</h2>
            {theme.isActive && <p className="fine">Ce thème est affiché : une image ajoutée apparaît tout de suite sur le site.</p>}
            <ImagePicker theme={theme} slot="logo" label="Logo" onChange={onChange}
              hint={theme.isDefault ? 'Vide : le nom du salon.' : 'Vide : le logo du thème par défaut.'} />
            <ImagePicker theme={theme} slot="banner" label="Image d’accueil" onChange={onChange} hint="Vide : les photos de vos coiffures." />
          </section>
        </div>
        <ThemePreview theme={{ ...look, logoUrl: theme.logoUrl ?? defaultLogo, bannerUrl: theme.bannerUrl }} />
      </div>
    </>
  )
}
