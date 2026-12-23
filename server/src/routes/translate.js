// Traduction des textes publiés via DeepL. Sans DEEPL_API_KEY, l'app affiche que le service n'est pas connecté.
import { Router } from 'express'
import { wrap, HttpError, str } from '../utils/http.js'

const r = Router()
const TARGETS = { fr: 'FR', en: 'EN-US', es: 'ES', pt: 'PT-BR', de: 'DE', it: 'IT', ar: 'AR', ru: 'RU', tr: 'TR', ja: 'JA' }
// Protège le quota DeepL : 150 000 caractères par heure et par personne (en mémoire, un seul serveur)
const HOURLY = 150_000
const usage = new Map()

r.get('/capabilities', (_req, res) => res.json({ enabled: !!process.env.DEEPL_API_KEY }))

r.post('/', wrap(async (req, res) => {
  const key = process.env.DEEPL_API_KEY
  if (!key) throw new HttpError(404, 'Traduction non disponible.')
  const text = str(req.body?.text, { field: 'texte', min: 1, max: 4000, trim: false })
  const target = Object.hasOwn(TARGETS, req.body?.target) ? TARGETS[req.body.target] : null
  if (!target) throw new HttpError(400, 'langue non prise en charge')
  const now = Date.now()
  let u = usage.get(req.user.id)
  if (!u || now - u.since > 3_600_000) usage.set(req.user.id, u = { since: now, chars: 0 })
  if (u.chars + text.length > HOURLY) throw new HttpError(429, 'Limite de traduction atteinte, réessayez plus tard.')
  u.chars += text.length

  const root = process.env.DEEPL_API_ROOT || (key.endsWith(':fx') ? 'https://api-free.deepl.com' : 'https://api.deepl.com')
  const out = await fetch(`${root}/v2/translate`, {
    method: 'POST',
    headers: { Authorization: `DeepL-Auth-Key ${key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ text: [text], target_lang: target, preserve_formatting: true }),
    signal: AbortSignal.timeout(20_000),
  }).catch(() => null)
  if (!out?.ok) {
    console.error('DeepL :', out?.status ?? 'injoignable')
    return res.status(502).json({ error: 'Le service de traduction ne répond pas, réessayez.' })
  }
  const data = await out.json()
  res.json({ text: data.translations[0].text })
}))

export default r
