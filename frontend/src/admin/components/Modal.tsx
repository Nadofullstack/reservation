import * as m from 'framer-motion/m'
import { type ReactNode, useEffect, useId, useRef } from 'react'
import { pop } from '../../lib/animations.ts'

type ModalProps = { title: string; busy?: boolean; onRequestClose: () => void; onClose: () => void; children: ReactNode }

/** Fenêtre à en-tête fixe. onRequestClose peut demander confirmation ; onClose ferme pour de bon. */
export function Modal({ title, busy, onRequestClose, onClose, children }: ModalProps) {
  const ref = useRef<HTMLDialogElement>(null)
  const titleId = useId()
  useEffect(() => {
    const before = document.activeElement
    if (!ref.current?.open) ref.current?.showModal()
    return () => { if (before instanceof HTMLElement) before.focus() }
  }, [])
  return (
    <m.dialog
      ref={ref} className="modal" aria-labelledby={titleId} {...pop} onClose={onClose}
      onCancel={(e) => { if (e.target === e.currentTarget) { e.preventDefault(); onRequestClose() } }}
    >
      <header>
        <h2 id={titleId}>{title}</h2>
        <button type="button" className="quiet" disabled={busy} onClick={onRequestClose}>Fermer</button>
      </header>
      {children}
    </m.dialog>
  )
}
