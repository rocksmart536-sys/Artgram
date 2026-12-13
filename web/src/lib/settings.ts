import { useSyncExternalStore } from 'react'

/** Réglages locaux, stockés sur l'appareil. */
export type Settings = {
  v: number                // version des réglages (pour les migrer)
  haptics: boolean
  calm: boolean            // réduit les animations
  readerSize: number       // taille du texte des livres (px)
  mangaFit: 'fit' | 'full' // pages de manga : ajustées à l'écran ou pleine largeur
  mangaMode: 'scroll' | 'paged' // défilement vertical (webtoon) ou page par page
  remember: boolean        // retient le dernier chapitre lu de chaque série
  bg: boolean              // fond animé
  bgEvery: number          // secondes entre deux images
  bgPickDessin: number     // -1 = les images défilent, sinon numéro de l'image fixe
  bgPickPoesie: number
  bgDim: number            // assombrissement 0.3 → 0.85
  bgBlur: number           // flou en px
}

export const DEFAULTS: Settings = {
  v: 2, haptics: true, calm: false, readerSize: 18, mangaFit: 'fit', mangaMode: 'scroll', remember: true,
  bg: true, bgEvery: 8, bgPickDessin: -1, bgPickPoesie: -1, bgDim: 0.68, bgBlur: 2,
}

const KEY = 'artgram:settings'

function read(): Settings {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Partial<Settings> | null
    // Réglages d'une ancienne version : on garde les choix de l'utilisateur, mais le fond d'écran animé revient (il avait été coupé par erreur)
    if (saved) return saved.v === DEFAULTS.v ? { ...DEFAULTS, ...saved } : { ...DEFAULTS, ...saved, v: DEFAULTS.v, bg: true, bgDim: DEFAULTS.bgDim, bgBlur: DEFAULTS.bgBlur }
    // Première ouverture avec cette version : on reprend l'ancien choix de fond et de taille de texte
    const old = JSON.parse(localStorage.getItem('artgram.bg') ?? '{}') as { dessin?: number | null; poesie?: number | null }
    const size = Number(localStorage.getItem('artgram.readerSize'))
    return {
      ...DEFAULTS,
      bgPickDessin: Number.isInteger(old.dessin) ? (old.dessin as number) : -1,
      bgPickPoesie: Number.isInteger(old.poesie) ? (old.poesie as number) : -1,
      readerSize: size >= 14 && size <= 30 ? size : DEFAULTS.readerSize,
    }
  } catch { return DEFAULTS }
}

let state: Settings = read()
const subs = new Set<() => void>()

/** Applique à la page ce qui relève du CSS (mode calme, fond). */
export function applySettings(s: Settings = state) {
  const root = document.documentElement
  root.toggleAttribute('data-calm', s.calm)
  root.style.setProperty('--bg-dim', String(s.bgDim))
  root.style.setProperty('--bg-blur', `${s.bgBlur}px`)
}

export const getSettings = () => state
export const hapticsEnabled = () => state.haptics

export function setSettings(patch: Partial<Settings>) {
  state = { ...state, ...patch }
  try { localStorage.setItem(KEY, JSON.stringify(state)) } catch { /* stockage indisponible : valable pour cette session */ }
  applySettings(state)
  subs.forEach(f => f())
}
export const resetSettings = () => setSettings(DEFAULTS)

const subscribe = (f: () => void) => { subs.add(f); return () => { subs.delete(f) } }
export function useSettings(): [Settings, (patch: Partial<Settings>) => void] {
  return [useSyncExternalStore(subscribe, getSettings, getSettings), setSettings]
}
