import { useCallback, useSyncExternalStore } from 'react'
import { getSettings, setSettings, subscribeSettings, type Lang } from '../lib/settings'
import { fr } from './fr'
import { en } from './en'

/** Traductions d'Artgram. Le français est la langue de référence : toute clé ajoutée à fr doit l'être aussi à en (TypeScript le vérifie). */
export type Key = keyof typeof fr
export type Params = Record<string, string | number>
export const LANGS: Lang[] = ['fr', 'en']
const dict: Record<Lang, Record<string, string>> = { fr, en }

export const getLang = (): Lang => getSettings().lang
export const setLang = (lang: Lang) => setSettings({ lang })

/** Code de langue pour les dates et nombres (Intl). */
export const localeOf = (lang: Lang = getLang()) => (lang === 'en' ? 'en-US' : 'fr-FR')

/** Traduit une clé. Les {variables} du texte sont remplacées par `params`. Hors composant React, utiliser cette fonction directement. */
export function t(key: Key, params?: Params, lang: Lang = getLang()): string {
  const text = dict[lang][key] ?? dict.fr[key] ?? key
  return params ? text.replace(/\{(\w+)\}/g, (m, k: string) => (k in params ? String(params[k]) : m)) : text
}

/** Pluriel : utilise les clés `base.one` et `base.other` (en français, 0 et 1 sont au singulier). */
export function tn(base: string, n: number, params?: Params, lang: Lang = getLang()): string {
  const one = lang === 'fr' ? n < 2 : n === 1
  return t(`${base}.${one ? 'one' : 'other'}` as Key, { n, ...params }, lang)
}

/** Dans un composant : `const { t, lang } = useT()`. Le composant se met à jour quand la langue change. */
export function useT() {
  const lang = useSyncExternalStore(subscribeSettings, getLang, getLang)
  const tr = useCallback((key: Key, params?: Params) => t(key, params, lang), [lang])
  const plural = useCallback((base: string, n: number, params?: Params) => tn(base, n, params, lang), [lang])
  return { t: tr, tn: plural, lang, setLang }
}
