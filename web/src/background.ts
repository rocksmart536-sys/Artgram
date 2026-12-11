import { useSyncExternalStore } from 'react'

export type Section = 'dessin' | 'poesie'

// Images de fond de chaque section (dossier web/public/images/bg).
// Pour en ajouter : déposer le fichier dans ce dossier et l'ajouter ici.
export const BG: Record<Section, string[]> = {
  dessin: [1, 2, 3, 4, 5].map(n => `/images/bg/dessin-${n}.jpg`),
  poesie: [1, 2, 3].map(n => `/images/bg/poesie-${n}.jpg`),
}
export const SECTION_LABEL: Record<Section, string> = { dessin: 'Dessin', poesie: 'Poésie' }

// fixed = index de l'image figée, ou null = les images défilent
type Prefs = Record<Section, number | null>
const KEY = 'artgram.bg'

function load(): Prefs {
  const out: Prefs = { dessin: null, poesie: null }
  try {
    const j = JSON.parse(localStorage.getItem(KEY) || '{}')
    ;(Object.keys(out) as Section[]).forEach(s => {
      const v = j[s]
      if (Number.isInteger(v) && v >= 0 && v < BG[s].length) out[s] = v
    })
  } catch { /* stockage indisponible : on garde le défilement */ }
  return out
}

let prefs: Prefs = load()
const subs = new Set<() => void>()

export function setFixed(section: Section, index: number | null) {
  prefs = { ...prefs, [section]: index }
  try { localStorage.setItem(KEY, JSON.stringify(prefs)) } catch { /* ignoré */ }
  subs.forEach(f => f())
}

export function useBgPrefs(): Prefs {
  return useSyncExternalStore(
    cb => { subs.add(cb); return () => { subs.delete(cb) } },
    () => prefs,
  )
}
