/** Sans compte cliente, les rendez-vous et coordonnées sont retenus sur l'appareil. */
const TOKENS = 'salon.rendezvous'
const CONTACT = 'salon.coordonnees'

function read<T>(key: string, fallback: T): T {
  try {
    return (JSON.parse(localStorage.getItem(key) ?? 'null') as T | null) ?? fallback
  } catch {
    return fallback
  }
}
function write(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value))
  } catch {
    // Navigation privée ou stockage plein : la réservation fonctionne quand même.
  }
}

export const savedTokens = () => read<string[]>(TOKENS, [])
export const saveToken = (token: string) => write(TOKENS, [token, ...savedTokens()].slice(0, 20))
export const savedContact = () => read(CONTACT, { name: '', phone: '' })
export const saveContact = (contact: { name: string; phone: string }) => write(CONTACT, contact)
