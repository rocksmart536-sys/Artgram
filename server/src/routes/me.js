import { Router } from 'express'
import { pool } from '../db/pool.js'
import { wrap, HttpError, str, UUID_RE } from '../utils/http.js'
import { IMAGE_MIMES } from '../config/writing.js'
import { TERMS_VERSION, SECTORS } from '../config/terms.js'

const r = Router()

// Profil de l'utilisateur connecté + type de compte.
export const publicMe = u => ({
  id: u.id, name: u.name, handle: u.handle, bio: u.bio, avatar_url: u.avatar_url, created_at: u.created_at,
  author_drawing: u.author_drawing, author_writing: u.author_writing, is_author: !!(u.author_drawing || u.author_writing),
  welcomed: !!u.welcomed_at,
})

r.get('/', (req, res) => res.json(publicMe(req.user)))

async function imageUrlFromFile(fileId, userId) {
  if (typeof fileId !== 'string' || !UUID_RE.test(fileId)) throw new HttpError(400, 'fichier invalide')
  const { rows } = await pool.query('SELECT id, mime FROM files WHERE id=$1 AND user_id=$2', [fileId, userId])
  if (!rows[0] || !IMAGE_MIMES.includes(rows[0].mime)) throw new HttpError(400, 'image introuvable (envoyez-la d’abord via POST /api/files)')
  return `/api/files/${rows[0].id}`
}

r.patch('/', wrap(async (req, res) => {
  const b = req.body || {}
  const name = b.name !== undefined ? str(b.name, { field: 'nom', min: 1, max: 60 }) : req.user.name
  const bio = b.bio !== undefined ? str(b.bio, { field: 'bio', max: 300 }) : req.user.bio
  const avatar = b.avatar_file_id !== undefined ? (b.avatar_file_id ? await imageUrlFromFile(b.avatar_file_id, req.user.id) : null) : req.user.avatar_url
  const { rows } = await pool.query('UPDATE users SET name=$2, bio=$3, avatar_url=$4 WHERE id=$1 RETURNING *', [req.user.id, name, bio, avatar])
  res.json(publicMe(rows[0]))
}))

// Devenir auteur : { sectors: ['drawing'|'writing', …], terms_version }
// Les secteurs s'ajoutent (un auteur de dessin peut plus tard devenir aussi auteur d'écrits).
r.post('/author', wrap(async (req, res) => {
  const b = req.body || {}
  if (b.terms_version !== TERMS_VERSION) throw new HttpError(409, 'Les conditions ont changé : rouvrez-les et acceptez-les à nouveau.')
  const sectors = Array.isArray(b.sectors) ? [...new Set(b.sectors)] : []
  if (!sectors.length || sectors.some(s => !SECTORS.includes(s))) throw new HttpError(400, 'Choisissez au moins un secteur (dessin ou écriture).')
  const { rows } = await pool.query(
    `UPDATE users SET
       author_drawing = author_drawing OR $2, author_writing = author_writing OR $3,
       author_since = COALESCE(author_since, now()), terms_version = $4
     WHERE id = $1 RETURNING *`,
    [req.user.id, sectors.includes('drawing'), sectors.includes('writing'), TERMS_VERSION])
  res.json(publicMe(rows[0]))
}))

// Le message de bienvenue ne s'affiche qu'une fois.
r.post('/welcomed', wrap(async (req, res) => {
  await pool.query('UPDATE users SET welcomed_at = COALESCE(welcomed_at, now()) WHERE id = $1', [req.user.id])
  res.json({ ok: true })
}))

export default r
