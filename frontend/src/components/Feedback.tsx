import * as m from 'framer-motion/m'
import type { ReactNode } from 'react'
import { appear } from '../lib/animations.ts'
import type { Status } from '../lib/api.ts'
import { STATUS } from '../lib/format.ts'

/** Pastille d'état d'un rendez-vous (en attente, confirmé…). */
export const Badge = ({ status }: { status: Status }) => <span className={`badge ${status}`}>{STATUS[status]}</span>

/** Message d'erreur ; n'affiche rien si le texte est vide. */
export const ErrorNote = ({ children }: { children: ReactNode }) =>
  children ? <m.p className="note error" role="alert" {...appear}>{children}</m.p> : null

export const Loading = () => <p className="loading" role="status">Chargement…</p>
