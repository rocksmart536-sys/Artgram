import { Router } from 'express'
import multer from 'multer'
import crypto from 'crypto'
import { pool } from '../db/pool.js'
import { auth } from '../middleware/auth.js'
import { wrap, HttpError, UUID_RE } from '../utils/http.js'
import { ALLOWED_MIMES, IMAGE_MIMES, DOC_FORMATS, MAX_DOC_BYTES, MAX_IMAGE_BYTES, MAX_DOC_MB, MAX_IMAGE_MB, sniffMime } from '../config/writing.js'

const r = Router()
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: MAX_DOC_BYTES, files: 1 } })

// Détermine le vrai type du fichier à partir de son contenu (+ extension pour les formats zip).
function resolveMime(file) {
  const sniffed = sniffMime(file.buffer)
  const ext = (file.originalname.split('.').pop() || '').toLowerCase()
  if (sniffed === 'application/zip') {
    if (ext === 'epub') return 'application/epub+zip'
    if (ext === 'docx') return 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
    return null
  }
  if (sniffed) return sniffed
  // Texte brut : aucune signature, on accepte .txt sans octet nul
  if (ext === 'txt' && !file.buffer.includes(0)) return 'text/plain'
  return null
}

// POST /api/files  (multipart, champ "file") → { id, url, mime, name, size, format }
r.post('/', auth, upload.single('file'), wrap(async (req, res) => {
  const f = req.file
  if (!f) throw new HttpError(400, 'fichier manquant (champ "file")')
  const mime = resolveMime(f)
  if (!mime || !ALLOWED_MIMES.includes(mime)) throw new HttpError(415, 'type de fichier non accepté (images, PDF, EPUB, DOCX, TXT)')
  const isImage = IMAGE_MIMES.includes(mime)
  if (isImage && f.size > MAX_IMAGE_BYTES) throw new HttpError(413, `Image trop lourde (max ${MAX_IMAGE_MB} Mo)`)
  if (f.size === 0) throw new HttpError(400, 'fichier vide')
  const id = crypto.randomUUID()
  // multer lit les noms en latin1 : on les remet en UTF-8
  const name = Buffer.from(f.originalname, 'latin1').toString('utf8').replace(/[\r\n\\/]/g, '_').slice(0, 200)
  await pool.query('INSERT INTO files (id,user_id,mime,name,size,data) VALUES ($1,$2,$3,$4,$5,$6)', [id, req.user.id, mime, name, f.size, f.buffer])
  res.status(201).json({ id, url: `/api/files/${id}`, mime, name, size: f.size, format: isImage ? 'image' : DOC_FORMATS[mime] })
}))

// GET /api/files/:id  — public (les <img> ne peuvent pas envoyer de header d'auth ; l'id est un UUID non devinable)
r.get('/:id', wrap(async (req, res) => {
  if (!UUID_RE.test(req.params.id)) throw new HttpError(404, 'introuvable')
  const { rows } = await pool.query('SELECT mime,name,size,data FROM files WHERE id=$1', [req.params.id])
  const f = rows[0]
  if (!f) throw new HttpError(404, 'introuvable')
  const inline = (IMAGE_MIMES.includes(f.mime) || f.mime === 'application/pdf') && req.query.download !== '1'
  res.set({
    'Content-Type': f.mime,
    'Content-Length': f.size,
    'Cache-Control': 'public, max-age=31536000, immutable',
    'X-Content-Type-Options': 'nosniff',
    'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'; sandbox",
    'Content-Disposition': `${inline ? 'inline' : 'attachment'}; filename*=UTF-8''${encodeURIComponent(f.name)}`,
  })
  res.send(f.data)
}))

// Erreurs multer → messages clairs
r.use((err, _req, res, next) => {
  if (err?.code === 'LIMIT_FILE_SIZE') return res.status(413).json({ error: `Fichier trop lourd (max ${MAX_DOC_MB} Mo)` })
  if (err?.name === 'MulterError') return res.status(400).json({ error: 'envoi invalide' })
  next(err)
})

export default r
