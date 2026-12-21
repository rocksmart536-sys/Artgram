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
  bgImage: boolean         // true = les images personnelles de l'utilisateur servent de fond ; false = fond classique d'Artgram
  bgDim: number            // assombrissement de l'image de fond 0.3 → 0.85
  bgSlide: boolean         // défilement automatique (utile seulement avec 2 images ou plus)
  bgEvery: number          // durée d'affichage de chaque image, en secondes
  bgBlurOn: boolean        // flou du fond d'écran activé (ne touche jamais le reste de l'interface)
  bgBlur: number           // intensité du flou en px (appliquée seulement si bgBlurOn)
  lang: Lang               // langue de l'interface
}

export type Lang = 'fr' | 'en'

export const DEFAULTS: Settings = {
  v: 4, haptics: true, calm: false, readerSize: 18, mangaFit: 'fit', mangaMode: 'scroll', remember: true,
  bgImage: false, bgDim: 0.68, bgSlide: false, bgEvery: 8, bgBlurOn: false, bgBlur: 6, lang: 'fr',
}
export const BG_EVERY_MIN = 3
export const BG_EVERY_MAX = 30

const KEY = 'artgram:settings'

/** Langue d'une toute première ouverture : anglais si Telegram ou le navigateur l'indiquent, français sinon. Les réglages déjà enregistrés gardent le français tant que l'utilisateur ne change rien. */
function firstLang(): Lang {
  try {
    const tgLang = (window.Telegram?.WebApp as { initDataUnsafe?: { user?: { language_code?: string } } } | undefined)?.initDataUnsafe?.user?.language_code
    const l = (tgLang ?? navigator.language ?? 'fr').toLowerCase()
    return l.startsWith('en') ? 'en' : 'fr'
  } catch { return 'fr' }
}

function read(): Settings {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? 'null') as (Partial<Settings> & Record<string, unknown>) | null
    if (saved) {
      // Réglages d'une version précédente : on garde les choix de l'utilisateur ; les anciennes options de fond animé (images qui défilent) n'existent plus
      const { bg: _bg, bgPickDessin: _d, bgPickPoesie: _p, ...keep } = saved
      void _bg; void _d; void _p
      if (!(Number(saved.v) >= 4)) delete keep.bgEvery // l'ancien « bgEvery » (avant la v4) n'avait pas la même unité
      const lang: Lang = keep.lang === 'en' ? 'en' : 'fr'
      // Avant la v4, le flou de l'image personnelle était toujours appliqué (bgBlur en px) : on le garde allumé s'il était non nul
      const blurOn = typeof keep.bgBlurOn === 'boolean' ? keep.bgBlurOn : keep.bgImage === true && Number(keep.bgBlur) > 0
      const every = Math.min(BG_EVERY_MAX, Math.max(BG_EVERY_MIN, Number(keep.bgEvery) || DEFAULTS.bgEvery))
      return { ...DEFAULTS, ...keep, v: DEFAULTS.v, lang, bgImage: keep.bgImage === true, bgSlide: keep.bgSlide === true, bgBlurOn: blurOn, bgEvery: every }
    }
    // Première ouverture : on reprend l'ancienne taille de texte
    const size = Number(localStorage.getItem('artgram.readerSize'))
    return { ...DEFAULTS, lang: firstLang(), readerSize: size >= 14 && size <= 30 ? size : DEFAULTS.readerSize }
  } catch { return { ...DEFAULTS, lang: firstLang() } }
}

let state: Settings = read()
const subs = new Set<() => void>()

/** Applique à la page ce qui relève du CSS (mode calme, fond). */
export function applySettings(s: Settings = state) {
  const root = document.documentElement
  root.toggleAttribute('data-calm', s.calm)
  root.style.setProperty('--bg-dim', String(s.bgDim))
  root.style.setProperty('--bg-blur', s.bgBlurOn ? `${s.bgBlur}px` : '0px')
  root.lang = s.lang
}

export const getSettings = () => state
export const hapticsEnabled = () => state.haptics

export function setSettings(patch: Partial<Settings>) {
  state = { ...state, ...patch }
  try { localStorage.setItem(KEY, JSON.stringify(state)) } catch { /* stockage indisponible : valable pour cette session */ }
  applySettings(state)
  subs.forEach(f => f())
}
/** Remet les réglages par défaut. La langue choisie est conservée. */
export const resetSettings = () => setSettings({ ...DEFAULTS, lang: state.lang })

export const subscribeSettings = (f: () => void) => { subs.add(f); return () => { subs.delete(f) } }
export function useSettings(): [Settings, (patch: Partial<Settings>) => void] {
  return [useSyncExternalStore(subscribeSettings, getSettings, getSettings), setSettings]
}
