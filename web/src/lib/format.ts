import type { Kind } from '../api'
import { localeOf, t } from '../i18n'

/** Libellé du type d'œuvre, dans la langue choisie (lu au moment de l'affichage). */
export const kindLabel: Record<Kind, string> = {
  get poem() { return t('kind.poem') }, get text() { return t('kind.text') }, get book() { return t('kind.book') }, get manga() { return t('kind.manga') },
}
export const isSeries = (k: Kind) => k === 'book' || k === 'manga'
const dec = (n: number) => (localeOf() === 'en-US' ? n.toFixed(1) : n.toFixed(1).replace('.', ','))
export const mb = (n: number) => t('unit.mb', { n: dec(n / 1024 / 1024) })
export const num = (n: number) => (n >= 10_000 ? t('unit.k', { n: Math.round(n / 1000) }) : n >= 1000 ? t('unit.k', { n: dec(n / 1000) }) : String(n))

export function timeAgo(iso: string) {
  const s = (Date.now() - new Date(iso).getTime()) / 1000
  if (s < 60) return t('time.now')
  if (s < 3600) return t('time.min', { n: Math.floor(s / 60) })
  if (s < 86400) return t('time.hour', { n: Math.floor(s / 3600) })
  if (s < 86400 * 7) return t('time.day', { n: Math.floor(s / 86400) })
  return new Date(iso).toLocaleDateString(localeOf(), { day: 'numeric', month: 'short', year: 'numeric' })
}

/** « demain à 18:00 », « le 14 déc. à 09:30 » : date de sortie d'un chapitre programmé. */
export function releaseLabel(iso: string) {
  const d = new Date(iso)
  const time = d.toLocaleTimeString(localeOf(), { hour: '2-digit', minute: '2-digit' })
  const days = Math.round((new Date(d.toDateString()).getTime() - new Date(new Date().toDateString()).getTime()) / 86400000)
  if (days === 0) return t('time.today', { t: time })
  if (days === 1) return t('time.tomorrow', { t: time })
  return t('time.onDate', { d: d.toLocaleDateString(localeOf(), { day: 'numeric', month: 'short' }), t: time })
}

/** Valeur d'un <input type="datetime-local"> (heure locale) pour une date. */
export function toLocalInput(d: Date) {
  const p = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`
}
