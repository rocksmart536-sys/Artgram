import type { Kind } from '../api'

export const kindLabel: Record<Kind, string> = { poem: 'Poème', text: 'Texte', book: 'Livre', manga: 'Manga' }
export const isSeries = (k: Kind) => k === 'book' || k === 'manga'
export const mb = (n: number) => (n / 1024 / 1024).toFixed(1).replace('.', ',') + ' Mo'
export const num = (n: number) => (n >= 10_000 ? Math.round(n / 1000) + ' k' : n >= 1000 ? (n / 1000).toFixed(1).replace('.', ',') + ' k' : String(n))

export function timeAgo(iso: string) {
  const s = (Date.now() - new Date(iso).getTime()) / 1000
  if (s < 60) return 'à l’instant'
  if (s < 3600) return `il y a ${Math.floor(s / 60)} min`
  if (s < 86400) return `il y a ${Math.floor(s / 3600)} h`
  if (s < 86400 * 7) return `il y a ${Math.floor(s / 86400)} j`
  return new Date(iso).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' })
}

/** « demain à 18:00 », « le 14 déc. à 09:30 » : date de sortie d'un chapitre programmé. */
export function releaseLabel(iso: string) {
  const d = new Date(iso)
  const t = d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })
  const days = Math.round((new Date(d.toDateString()).getTime() - new Date(new Date().toDateString()).getTime()) / 86400000)
  if (days === 0) return `aujourd’hui à ${t}`
  if (days === 1) return `demain à ${t}`
  return `le ${d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })} à ${t}`
}

/** Valeur d'un <input type="datetime-local"> (heure locale) pour une date. */
export function toLocalInput(d: Date) {
  const p = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`
}
