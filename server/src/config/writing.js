import { HttpError } from '../utils/http.js'

// ─── Limites d'upload ───
export const MAX_DOC_MB = 20          // PDF / EPUB / DOCX / TXT
export const MAX_IMAGE_MB = 10        // images (couvertures, dessins, avatars)
export const MAX_DOC_BYTES = MAX_DOC_MB * 1024 * 1024
export const MAX_IMAGE_BYTES = MAX_IMAGE_MB * 1024 * 1024
export const MAX_VIDEO_MB = 40         // tutoriels vidéo (mp4 / webm)
export const MAX_VIDEO_BYTES = MAX_VIDEO_MB * 1024 * 1024
export const MAX_FILES_PER_WORK = 5
export const MAX_PAGES_PER_CHAPTER = 80 // pages d'un chapitre de manga

// ─── Types de fichiers acceptés (mime → format) + signature (magic bytes) ───
export const IMAGE_MIMES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif']
export const DOC_FORMATS = {
  'application/pdf': 'pdf',
  'application/epub+zip': 'epub',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': 'docx',
  'text/plain': 'txt',
}
export const VIDEO_MIMES = ['video/mp4', 'video/webm']
export const ALLOWED_MIMES = [...IMAGE_MIMES, ...VIDEO_MIMES, ...Object.keys(DOC_FORMATS)]

// Vérifie que le contenu correspond bien au type annoncé (le mime envoyé par le client n'est pas fiable).
export function sniffMime(buf) {
  const b = buf.subarray(0, 12)
  const ascii = b.toString('latin1')
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'image/jpeg'
  if (ascii.startsWith('\x89PNG\r\n\x1a\n')) return 'image/png'
  if (ascii.startsWith('GIF87a') || ascii.startsWith('GIF89a')) return 'image/gif'
  if (ascii.startsWith('RIFF') && ascii.slice(8, 12) === 'WEBP') return 'image/webp'
  if (ascii.startsWith('%PDF-')) return 'application/pdf'
  if (ascii.startsWith('PK\x03\x04')) return 'application/zip' // epub / docx : affiné par l'extension
  if (ascii.slice(4, 8) === 'ftyp') return 'video/mp4'
  if (b[0] === 0x1a && b[1] === 0x45 && b[2] === 0xdf && b[3] === 0xa3) return 'video/webm'
  return null
}

// ─── Contenus ───
// Séries à chapitres : manga (pages dessinées) et book (texte, façon Wattpad). Pièces uniques : poem, text.
export const KINDS = ['poem', 'text', 'book', 'manga']
export const SERIES_KINDS = ['book', 'manga']
// Secteur de publication requis pour chaque type : dessin (dessins, mangas) ou écriture (livres, poèmes, textes)
export const kindSector = kind => (kind === 'manga' ? 'drawing' : 'writing')
export const LIMITS = { title: 120, synopsis: 2000, poem: 20000, text: 100000, chapter: 100000, comment: 1000, tutorial: 3000 }

export const POST_CATEGORIES = ['Illustration', 'Croquis', 'Manga', 'Digital', 'Tradi', 'Graffiti', 'Colorisation']
export const TUTORIAL_CATEGORIES = ['Dessin', 'Manga', 'Colorisation', 'Anatomie', 'Digital Art', 'Écriture', 'Autre']
export const MANGA_GENRES = ['Shonen', 'Seinen', 'Shojo', 'Action', 'Aventure', 'Fantasy', 'Romance', 'Comédie', 'Drame', 'Horreur', 'Slice of life', 'Science-fiction', 'Autre']

export const GENRES = [
  'Poésie', 'Romance', 'Fantasy', 'Science-fiction', 'Thriller', 'Aventure', 'Drame',
  'Horreur', 'Humour', 'Fan-fiction', 'Jeunesse', 'Spiritualité', 'Slam', 'Autre',
]

// Polices autorisées (le CSS correspondant est côté front : web/src/writing.ts)
export const FONTS = [
  { key: 'serif', label: 'Classique' },
  { key: 'elegant', label: 'Élégante' },
  { key: 'sans', label: 'Moderne' },
  { key: 'hand', label: 'Manuscrite' },
  { key: 'mono', label: 'Machine à écrire' },
]
export const ALIGNS = ['left', 'center', 'right']

// Thèmes prêts à l'emploi proposés à l'auteur (il peut aussi choisir ses propres couleurs)
export const PRESETS = [
  { key: 'nuit',      label: 'Nuit',        bg: '#0f0c1d', fg: '#f3eefc', accent: '#a855f7', font: 'serif',   align: 'center' },
  { key: 'parchemin', label: 'Parchemin',   bg: '#f4ead5', fg: '#3b2a1a', accent: '#8b5e34', font: 'elegant', align: 'left' },
  { key: 'rose',      label: 'Rose poudré', bg: '#ffe4ee', fg: '#4a1d33', accent: '#e0457b', font: 'hand',    align: 'center' },
  { key: 'ocean',     label: 'Océan',       bg: '#07252f', bg2: '#0d4f5c', fg: '#d8f3f0', accent: '#2ec4b6', font: 'sans', align: 'left' },
  { key: 'foret',     label: 'Forêt',       bg: '#10231a', fg: '#dff2e1', accent: '#6fcf97', font: 'serif',   align: 'left' },
  { key: 'aurore',    label: 'Aurore',      bg: '#ff9a8b', bg2: '#6a3d9a', fg: '#ffffff', accent: '#ffe66d', font: 'elegant', align: 'center' },
  { key: 'encre',     label: 'Encre',       bg: '#ffffff', fg: '#111111', accent: '#111111', font: 'mono',    align: 'left' },
]
export const DEFAULT_THEME = PRESETS[0]

const HEX = /^#[0-9a-fA-F]{6}$/

// Valide et normalise un thème venant du client (jamais de CSS libre : uniquement des valeurs de la liste blanche).
export function cleanTheme(input) {
  if (input == null) return { ...DEFAULT_THEME }
  if (typeof input !== 'object' || Array.isArray(input)) throw new HttpError(400, 'theme invalide')
  const out = {}
  for (const k of ['bg', 'fg', 'accent']) {
    const v = input[k] ?? DEFAULT_THEME[k]
    if (typeof v !== 'string' || !HEX.test(v)) throw new HttpError(400, `couleur "${k}" invalide (format #rrggbb)`)
    out[k] = v.toLowerCase()
  }
  if (input.bg2 != null && input.bg2 !== '') {
    if (typeof input.bg2 !== 'string' || !HEX.test(input.bg2)) throw new HttpError(400, 'couleur "bg2" invalide (format #rrggbb)')
    out.bg2 = input.bg2.toLowerCase()
  }
  const font = input.font ?? DEFAULT_THEME.font
  if (!FONTS.some(f => f.key === font)) throw new HttpError(400, 'police invalide')
  out.font = font
  const align = input.align ?? DEFAULT_THEME.align
  if (!ALIGNS.includes(align)) throw new HttpError(400, 'alignement invalide')
  out.align = align
  if (input.preset != null) {
    if (!PRESETS.some(p => p.key === input.preset)) throw new HttpError(400, 'preset invalide')
    out.preset = input.preset
  }
  return out
}

export const LANGUAGES = { fr: 'Français', en: 'English', es: 'Español', pt: 'Português', ar: 'العربية' }
export const COPYRIGHTS = { all_rights: 'Tous droits réservés', cc: 'Creative Commons (partage libre avec mention)' }
export const MAX_TAGS = 10
export const LIMITS_EXTRA = { note: 1000 }

/** Tags façon Wattpad : mots courts sans # ni espaces, en minuscules, 10 maximum. */
export function cleanTags(input) {
  if (input == null) return null
  if (!Array.isArray(input)) throw new Error('tags invalides')
  const out = []
  for (const t of input) {
    const tag = String(t).toLowerCase().replace(/^#+/, '').replace(/[^\p{L}\p{N}_-]+/gu, '').slice(0, 30)
    if (tag && !out.includes(tag)) out.push(tag)
  }
  return out.slice(0, MAX_TAGS)
}
/** Nombre de mots d'un texte (pour les livres). */
export const countWords = text => (String(text).trim() ? String(text).trim().split(/\s+/).length : 0)
