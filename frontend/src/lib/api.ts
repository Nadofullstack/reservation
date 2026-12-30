import { useCallback, useEffect, useState } from 'react'
import type { Theme } from './theme.ts'

export type Option = { id: number; name: string }
export type Media = { id: number; kind: 'image' | 'video'; url: string }
export type Service = {
  id: number; name: string; description: string
  active: boolean; options: Option[]; media: Media[]
}
export type Hours = { weekday: number; isOpen: boolean; openMin: number; closeMin: number }
export type Salon = {
  name: string; phone: string; address: string; countryCode: string; timeZone: string
  confirmHours: number; cancelHours: number; hours: Hours[]; theme: Theme
}
export type DaySlots = { date: string; slots: string[] }
export type Status = 'pending' | 'confirmed' | 'refused' | 'cancelled' | 'expired' | 'done' | 'no_show'
export type Booking = {
  token: string; serviceName: string; options: string[]; name: string
  start: string; end: string; status: Status; reason: string; canCancel: boolean; answerBefore: string
}
export type AdminBooking = Booking & { id: number; phone: string; message: string; started: boolean; reminded: boolean }
export type Closure = { id: number; startDate: string; endDate: string; reason: string }
export type Settings = {
  salonName: string; phone: string; address: string; leadHours: number
  confirmHours: number; cancelHours: number; windowDays: number; countryCode: string; timeZone: string
}

export class ApiError extends Error {
  code?: string
  constructor(message: string, code?: string) {
    super(message)
    this.code = code
  }
}

export async function api<T>(path: string, method = 'GET', body?: unknown): Promise<T> {
  const isForm = body instanceof FormData
  let res: Response
  try {
    res = await fetch(`/api${path}`, {
      method,
      headers: { 'X-Salon': '1', ...(body && !isForm ? { 'Content-Type': 'application/json' } : {}) },
      body: isForm ? body : body ? JSON.stringify(body) : undefined,
      // L'envoi se termine même si WhatsApp passe au premier plan (impossible pour les gros fichiers).
      keepalive: !isForm && method !== 'GET',
    })
  } catch {
    throw new ApiError('Connexion impossible. Vérifiez votre réseau puis réessayez.')
  }
  const data = await res.json().catch(() => null)
  if (!res.ok || data === null) {
    throw new ApiError(data?.error ?? 'Le serveur ne répond pas. Réessayez dans un instant.', data?.code)
  }
  return data as T
}

export const messageOf = (error: unknown) => (error instanceof Error ? error.message : 'Une erreur est survenue')

/** Charge une adresse de l'API. Avec pollMs : relue à intervalle régulier et au retour sur l'onglet. */
export function useApi<T>(path: string, pollMs = 0) {
  const [state, setState] = useState<{ path: string; data?: T; error?: ApiError }>({ path })
  const [tick, setTick] = useState(0)
  useEffect(() => {
    let alive = true
    const load = () => api<T>(path).then(
      (data) => { if (alive) setState({ path, data }) },
      // Une coupure passagère ne fait pas disparaître ce qui est déjà affiché.
      (error: ApiError) => {
        if (alive) setState((old) => ({ path, data: old.path === path ? old.data : undefined, error }))
      },
    )
    void load()
    const timer = pollMs ? setInterval(load, pollMs) : undefined
    // Avec un rafraîchissement, on relit aussi dès que l'onglet redevient visible.
    const onVisible = () => { if (pollMs && document.visibilityState === 'visible') void load() }
    document.addEventListener('visibilitychange', onVisible)
    return () => { alive = false; clearInterval(timer); document.removeEventListener('visibilitychange', onVisible) }
  }, [path, pollMs, tick])
  const reload = useCallback(() => setTick((t) => t + 1), [])
  const current = state.path === path ? state : undefined
  return { data: current?.data, error: current?.error, reload }
}
