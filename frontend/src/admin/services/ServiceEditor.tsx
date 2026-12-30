import * as m from 'framer-motion/m'
import { type ChangeEvent, type FormEvent, useEffect, useRef, useState } from 'react'
import { appear } from '../../lib/animations.ts'
import { api, messageOf, type Media, type Service } from '../../lib/api.ts'
import { Cover } from '../../components/Cover.tsx'
import { ErrorNote } from '../../components/Feedback.tsx'
import { Field } from '../../components/Field.tsx'
import { shrink } from '../lib/image.ts'
import { Modal } from '../components/Modal.tsx'

const MAX_FILES = 20
const MAX_VIDEO_MB = 80

type PendingFile = { id: number; blob: Blob; preview: Media }

/** Fenêtre d'ajout ou de modification. Rien n'est envoyé avant « Enregistrer ». */
export default function ServiceEditor({ service, onClose }: { service: Service | null; onClose: () => void }) {
  // Devient la coiffure créée si l'envoi d'une photo échoue : on peut alors réessayer sans doublon.
  const [saved, setSaved] = useState(service)
  const [form, setForm] = useState({
    name: service?.name ?? '', description: service?.description ?? '', active: service?.active ?? true,
  })
  const [options, setOptions] = useState(() => (service?.options ?? []).map((o) => ({
    key: String(o.id), id: o.id as number | undefined, name: o.name,
  })))
  const [media, setMedia] = useState(service?.media ?? [])
  const [removed, setRemoved] = useState<number[]>([])
  const [pending, setPending] = useState<PendingFile[]>([])
  const urls = useRef<string[]>([])
  const [dirty, setDirty] = useState(false)
  const [error, setError] = useState('')
  const [progress, setProgress] = useState('')
  const [asking, setAsking] = useState<'close' | 'delete' | null>(null)

  useEffect(() => {
    const list = urls.current
    return () => list.forEach((url) => URL.revokeObjectURL(url))
  }, [])

  const set = (patch: Partial<typeof form>) => { setDirty(true); setForm({ ...form, ...patch }) }
  const changeOptions = (next: typeof options) => { setDirty(true); setOptions(next) }
  const renameOption = (key: string, name: string) => changeOptions(options.map((o) => (o.key === key ? { ...o, name } : o)))

  function requestClose() {
    if (progress) return
    if (dirty) setAsking('close')
    else onClose()
  }

  async function addFiles(event: ChangeEvent<HTMLInputElement>) {
    const input = event.target
    const files = [...(input.files ?? [])]
    const problems: string[] = []
    setError('')
    setProgress('Préparation…')
    let room = MAX_FILES - media.length - pending.length
    for (const file of files) {
      try {
        if (room <= 0) throw new Error(`${MAX_FILES} photos et vidéos maximum par coiffure.`)
        if (file.type.startsWith('video/') && file.size > MAX_VIDEO_MB * 1024 * 1024) {
          throw new Error(`« ${file.name} » est trop lourde : ${MAX_VIDEO_MB} Mo maximum par vidéo.`)
        }
        const blob = await shrink(file)
        const url = URL.createObjectURL(blob)
        urls.current.push(url)
        const id = -urls.current.length
        const kind = file.type.startsWith('video/') ? 'video' : 'image'
        setPending((list) => [...list, { id, blob, preview: { id, kind, url } }])
        setDirty(true)
        room--
      } catch (e) {
        problems.push(messageOf(e))
      }
    }
    setError([...new Set(problems)].join(' '))
    setProgress('')
    input.value = ''
  }

  async function save(event: FormEvent) {
    event.preventDefault()
    setError('')
    setProgress('Enregistrement…')
    let current: Service | null = null
    try {
      current = await api<Service>(saved ? `/admin/services/${saved.id}` : '/admin/services', saved ? 'PUT' : 'POST', {
        name: form.name, description: form.description, active: form.active,
        options: options.map((o) => ({ id: o.id, name: o.name })),
      })
      setSaved(current)
      for (const id of removed) {
        await api(`/admin/media/${id}`, 'DELETE')
        setRemoved((list) => list.filter((x) => x !== id))
      }
      for (const [i, file] of pending.entries()) {
        setProgress(`Envoi ${i + 1} sur ${pending.length}…`)
        const body = new FormData()
        body.append('file', file.blob, 'fichier')
        const result = await api<Service>(`/admin/services/${current.id}/media`, 'POST', body)
        setMedia(result.media.filter((x) => !removed.includes(x.id)))
        setPending((list) => list.filter((x) => x.id !== file.id))
      }
      onClose()
    } catch (e) {
      setError(current ? `La coiffure est enregistrée, mais pas toutes les photos et vidéos. ${messageOf(e)}` : messageOf(e))
      setProgress('')
    }
  }

  async function remove() {
    setError('')
    setProgress('Suppression…')
    try {
      await api(`/admin/services/${saved!.id}`, 'DELETE')
      onClose()
    } catch (e) {
      setError(messageOf(e))
      setProgress('')
    }
  }

  function removeMedia(id: number) {
    setDirty(true)
    if (id < 0) return setPending(pending.filter((p) => p.id !== id))
    setMedia(media.filter((x) => x.id !== id))
    setRemoved([...removed, id])
  }

  const thumbs = [...media, ...pending.map((p) => p.preview)]
  const busy = !!progress

  return (
    <Modal title={service ? service.name : 'Nouvelle coiffure'} busy={busy} onRequestClose={requestClose} onClose={onClose}>
      <form onSubmit={save}>
        <div className="modal-body">
          <Field label="Nom"><input required minLength={2} maxLength={80} value={form.name} onChange={(e) => set({ name: e.target.value })} /></Field>
          <h3>Photos et vidéos</h3>
          <ul className="thumbs">
            {thumbs.map((x, i) => (
              <m.li key={x.id} {...appear}>
                <Cover media={[x]} alt={x.kind === 'video' ? 'Vidéo' : 'Photo'} />
                {i === 0 && <span className="cover-tag">Couverture</span>}
                <button type="button" className="quiet" disabled={busy} onClick={() => removeMedia(x.id)}>Retirer</button>
              </m.li>
            ))}
            <li>
              <label className={`upload drop ${busy ? 'busy' : ''}`}>
                <b aria-hidden="true">+</b>
                Ajouter des photos ou vidéos
                <input type="file" multiple accept="image/*,video/mp4,video/webm,video/quicktime" disabled={busy} onChange={addFiles} />
              </label>
            </li>
          </ul>
          <p className="fine">La première sert de couverture. Vidéos : {MAX_VIDEO_MB} Mo maximum.</p>

          <Field label="Description (facultatif)">
            <textarea rows={3} maxLength={1000} value={form.description} onChange={(e) => set({ description: e.target.value })} />
          </Field>

          <h3>Options</h3>
          <p className="fine">Par exemple une longueur, des mèches fournies ou une coloration. La cliente choisit en réservant.</p>
          {options.map((o) => (
            <m.div key={o.key} className="option-edit" {...appear}>
              <Field label="Nom de l’option"><input required maxLength={80} value={o.name} onChange={(e) => renameOption(o.key, e.target.value)} /></Field>
              <button type="button" className="quiet" onClick={() => changeOptions(options.filter((x) => x.key !== o.key))}>Retirer</button>
            </m.div>
          ))}
          <button type="button" className="quiet" onClick={() => changeOptions([...options, { key: crypto.randomUUID(), id: undefined, name: '' }])}>
            Ajouter une option
          </button>

          <label className="option">
            <input type="checkbox" checked={form.active} onChange={(e) => set({ active: e.target.checked })} />
            <span>Visible sur le site</span>
          </label>
        </div>

        <footer>
          <ErrorNote>{error}</ErrorNote>
          {asking ? (
            <m.div key={asking} className="modal-ask" {...appear}>
              <p>{asking === 'close'
                ? 'Fermer sans enregistrer vos changements ?'
                : 'Supprimer cette coiffure avec ses photos et vidéos ? Les rendez-vous déjà pris sont conservés.'}</p>
              <button type="button" className="danger" disabled={busy} onClick={asking === 'close' ? onClose : remove}>
                {asking === 'close' ? 'Oui, fermer' : 'Oui, supprimer'}
              </button>
              <button type="button" className="quiet" disabled={busy} onClick={() => setAsking(null)}>Non, revenir</button>
            </m.div>
          ) : (
            <div className="modal-actions">
              {saved && <button type="button" className="quiet" disabled={busy} onClick={() => setAsking('delete')}>Supprimer</button>}
              <button className="button" disabled={busy}>{progress || 'Enregistrer'}</button>
            </div>
          )}
        </footer>
      </form>
    </Modal>
  )
}
