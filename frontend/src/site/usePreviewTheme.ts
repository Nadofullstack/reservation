import { useEffect, useState } from 'react'
import { isPreview, PREVIEW_READY, type PreviewMessage, type Theme } from '../lib/theme.ts'

/** Dans l'aperçu de l'espace admin, le thème vient de l'éditeur et non du serveur. */
export function usePreviewTheme() {
  const [theme, setTheme] = useState<Theme | null>(null)
  useEffect(() => {
    if (!isPreview) return
    const onMessage = (e: MessageEvent<PreviewMessage>) => {
      if (e.origin === location.origin && e.source === window.parent && e.data?.type === 'salon:theme') setTheme(e.data.theme)
    }
    window.addEventListener('message', onMessage)
    window.parent.postMessage(PREVIEW_READY, location.origin)
    return () => window.removeEventListener('message', onMessage)
  }, [])
  return theme
}
