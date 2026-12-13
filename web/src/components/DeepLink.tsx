import { useEffect } from 'react'
import { useNavigate } from 'react-router-dom'

/**
 * Ouvre le bon écran quand l'app est lancée depuis un message du bot : `?go=/serie/12/lire/40`.
 * Seuls les chemins internes sûrs sont acceptés.
 */
export default function DeepLink() {
  const nav = useNavigate()
  useEffect(() => {
    const q = new URLSearchParams(window.location.search)
    const go = q.get('go')
    if (!go) return
    window.history.replaceState(null, '', window.location.pathname) // pas de seconde ouverture au rechargement
    if (/^\/[\w\-/]*$/.test(go) && !go.startsWith('//')) nav(go)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  return null
}
