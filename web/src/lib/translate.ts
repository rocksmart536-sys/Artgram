import { useEffect, useState } from 'react'
import { req } from '../api'

/** Traduction du contenu littéraire (textes publiés). Différent de la traduction de l'interface (src/i18n).
 *
 *  Architecture : l'écran n'appelle qu'un « fournisseur » (TranslationProvider). Aucun service n'est connecté pour l'instant :
 *  le fournisseur par défaut interroge le serveur, détecte qu'il ne gère pas la traduction, et l'interface l'indique clairement.
 *  Pour brancher un service plus tard, soit le serveur implémente le contrat ci-dessous, soit on appelle `setTranslationProvider(monFournisseur)`.
 *    GET  /api/translate/capabilities          → { enabled: true }
 *    POST /api/translate  { text, target, source? } → { text }     (target : code de langue, ex. "en")
 *  Le texte original n'est jamais modifié : la traduction n'existe que dans l'affichage (et un cache de session). */
export interface TranslationProvider {
  available(): Promise<boolean>
  translate(text: string, target: string, source?: string): Promise<string>
}

const httpProvider: TranslationProvider = {
  available: () => req<{ enabled: boolean }>('/translate/capabilities').then(r => !!r.enabled).catch(() => false),
  translate: (text, target, source) => req<{ text: string }>('/translate', 'POST', { text, target, source }).then(r => r.text),
}

let provider: TranslationProvider = httpProvider
let probe: Promise<boolean> | null = null
export function setTranslationProvider(p: TranslationProvider) { provider = p; probe = null }

/** Le service de traduction est-il connecté ? null tant que la vérification n'est pas terminée. */
export function useTranslationAvailable(): boolean | null {
  const [ok, setOk] = useState<boolean | null>(null)
  useEffect(() => { let live = true; (probe ??= provider.available()).then(v => { if (live) setOk(v) }); return () => { live = false } }, [])
  return ok
}

/** Langues proposées (noms dans leur propre langue). */
export const TARGET_LANGS: [code: string, label: string][] = [
  ['fr', 'Français'], ['en', 'English'], ['es', 'Español'], ['pt', 'Português'], ['de', 'Deutsch'], ['it', 'Italiano'], ['ar', 'العربية'], ['ru', 'Русский'], ['tr', 'Türkçe'], ['ja', '日本語'],
]

const CHUNK = 3500
/** Découpe un long texte en morceaux d'au plus ~3 500 caractères, en coupant aux paragraphes (puis aux phrases) pour ne pas casser le sens. */
export function chunkText(text: string, max = CHUNK): string[] {
  const out: string[] = []
  let cur = ''
  const push = () => { if (cur) { out.push(cur); cur = '' } }
  for (const para of text.split(/(\n{2,})/)) {
    if ((cur + para).length <= max) { cur += para; continue }
    push()
    if (para.length <= max) { cur = para; continue }
    for (const s of para.split(/(?<=[.!?…。])\s+/)) {
      if ((cur + ' ' + s).length > max) push()
      cur = cur ? cur + ' ' + s : s
      while (cur.length > max) { out.push(cur.slice(0, max)); cur = cur.slice(max) }
    }
  }
  push()
  return out.filter(c => c.trim())
}

const cache = new Map<string, string[]>() // clé : id + langue ; valeur : morceaux déjà traduits (reprise après une erreur)
export async function translateLong(id: string, text: string, target: string, onProgress: (done: number, total: number) => void, signal: { cancelled: boolean }): Promise<string> {
  const chunks = chunkText(text)
  const key = `${id}|${target}|${text.length}`
  const done = cache.get(key) ?? []
  cache.set(key, done)
  for (let i = done.length; i < chunks.length; i++) {
    if (signal.cancelled) throw new Error('cancelled')
    onProgress(i, chunks.length)
    done.push(await provider.translate(chunks[i], target))
  }
  onProgress(chunks.length, chunks.length)
  return done.join('\n\n')
}
export const cachedTranslation = (id: string, text: string, target: string) => {
  const d = cache.get(`${id}|${target}|${text.length}`)
  return d && d.length === chunkText(text).length ? d.join('\n\n') : null
}
