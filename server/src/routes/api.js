import { Router } from 'express'
import { pool } from '../db/pool.js'
import { auth } from '../middleware/auth.js'
import { wrap, HttpError, idParam, str, UUID_RE, likePattern, paging } from '../utils/http.js'
import { IMAGE_MIMES } from '../config/writing.js'
import works, { chapters } from './works.js'

const r = Router()
r.use(auth)
r.param('id', idParam)
r.param('cid', idParam)

// ─────────────── Profil ───────────────
r.get('/me', (req, res) => res.json(req.user))

async function imageUrlFromFile(fileId, userId) {
  if (typeof fileId !== 'string' || !UUID_RE.test(fileId)) throw new HttpError(400, 'fichier invalide')
  const { rows } = await pool.query('SELECT id, mime FROM files WHERE id=$1 AND user_id=$2', [fileId, userId])
  if (!rows[0] || !IMAGE_MIMES.includes(rows[0].mime)) throw new HttpError(400, 'image introuvable (envoyez-la d’abord via POST /api/files)')
  return `/api/files/${rows[0].id}`
}

r.patch('/me', wrap(async (req, res) => {
  const b = req.body || {}
  const name = b.name !== undefined ? str(b.name, { field: 'nom', min: 1, max: 60 }) : req.user.name
  const bio = b.bio !== undefined ? str(b.bio, { field: 'bio', max: 300 }) : req.user.bio
  const avatar = b.avatar_file_id !== undefined ? (b.avatar_file_id ? await imageUrlFromFile(b.avatar_file_id, req.user.id) : null) : req.user.avatar_url
  const { rows } = await pool.query('UPDATE users SET name=$2, bio=$3, avatar_url=$4 WHERE id=$1 RETURNING *', [req.user.id, name, bio, avatar])
  res.json(rows[0])
}))

// ─────────────── Dessins / œuvres (posts) ───────────────
// $1 = utilisateur courant
const POST_COLS = `
  p.*, u.name AS artist_name, u.handle, u.avatar_url,
  (SELECT count(*) FROM likes l WHERE l.post_id = p.id)::int AS likes,
  (SELECT count(*) FROM comments c WHERE c.post_id = p.id)::int AS comments,
  EXISTS (SELECT 1 FROM likes l WHERE l.post_id = p.id AND l.user_id = $1) AS liked,
  EXISTS (SELECT 1 FROM saves s WHERE s.post_id = p.id AND s.user_id = $1) AS saved`

// Fil d'actualité : ?cat=manga ?q= ?user=me|<id> ?saved=1 ?limit= ?offset=
r.get('/posts', wrap(async (req, res) => {
  const { cat, q, user, saved } = req.query
  const params = [req.user.id]
  const where = ['TRUE']
  const add = v => { params.push(v); return '$' + params.length }
  if (cat && cat !== 'Tous') where.push(`p.category = ${add(String(cat))}`)
  if (q) { const p = add(likePattern(String(q).slice(0, 80))); where.push(`(p.title ILIKE ${p} OR u.name ILIKE ${p} OR u.handle ILIKE ${p})`) }
  if (user) {
    if (user !== 'me' && !/^\d{1,15}$/.test(user)) throw new HttpError(400, 'user invalide')
    where.push(`p.user_id = ${user === 'me' ? '$1' : add(user)}`)
  }
  if (saved === '1') where.push('EXISTS (SELECT 1 FROM saves s WHERE s.post_id = p.id AND s.user_id = $1)')
  const { limit, offset } = paging(req.query)
  const { rows } = await pool.query(
    `SELECT ${POST_COLS} FROM posts p JOIN users u ON u.id = p.user_id
     WHERE ${where.join(' AND ')} ORDER BY p.created_at DESC LIMIT ${limit} OFFSET ${offset}`, params)
  res.json(rows)
}))

r.get('/posts/:id', wrap(async (req, res) => {
  const { rows } = await pool.query(`SELECT ${POST_COLS} FROM posts p JOIN users u ON u.id = p.user_id WHERE p.id = $2`, [req.user.id, req.params.id])
  if (!rows[0]) throw new HttpError(404, 'introuvable')
  res.json(rows[0])
}))

// Corps : { title, caption?, category?, ratio?, image_file_id }  (ou image_url déjà hébergée)
r.post('/posts', wrap(async (req, res) => {
  const b = req.body || {}
  const title = str(b.title, { field: 'titre', min: 1, max: 120 })
  const caption = str(b.caption ?? '', { field: 'légende', max: 2000 })
  const category = b.category ? str(b.category, { field: 'catégorie', max: 40 }) : null
  const ratio = typeof b.ratio === 'string' && /^\d{1,4}\/\d{1,4}$/.test(b.ratio) ? b.ratio : '1/1'
  let image_url = null
  if (b.image_file_id) image_url = await imageUrlFromFile(b.image_file_id, req.user.id)
  else if (typeof b.image_url === 'string' && (b.image_url.startsWith('/api/files/') || /^https:\/\//.test(b.image_url))) image_url = b.image_url.slice(0, 500)
  if (!image_url) throw new HttpError(400, 'image_file_id requis')
  const { rows } = await pool.query(
    `INSERT INTO posts (user_id,title,caption,category,image_url,ratio) VALUES ($1,$2,$3,$4,$5,$6) RETURNING *`,
    [req.user.id, title, caption, category, image_url, ratio])
  res.status(201).json(rows[0])
}))

r.delete('/posts/:id', wrap(async (req, res) => {
  const { rows } = await pool.query('DELETE FROM posts WHERE id=$1 AND user_id=$2 RETURNING image_url', [req.params.id, req.user.id])
  if (!rows[0]) throw new HttpError(404, 'introuvable')
  const m = /^\/api\/files\/([0-9a-f-]{36})$/i.exec(rows[0].image_url || '')
  if (m) await pool.query('DELETE FROM files WHERE id=$1 AND user_id=$2', [m[1], req.user.id])
  res.json({ ok: true })
}))

async function togglePost(table, req, res, key) {
  const ex = await pool.query('SELECT 1 FROM posts WHERE id=$1', [req.params.id])
  if (!ex.rowCount) throw new HttpError(404, 'introuvable')
  const del = await pool.query(`DELETE FROM ${table} WHERE user_id=$1 AND post_id=$2`, [req.user.id, req.params.id])
  if (!del.rowCount) await pool.query(`INSERT INTO ${table} (user_id, post_id) VALUES ($1,$2) ON CONFLICT DO NOTHING`, [req.user.id, req.params.id])
  const { rows } = await pool.query(`SELECT count(*)::int AS n FROM ${table} WHERE post_id=$1`, [req.params.id])
  res.json({ [key]: !del.rowCount, count: rows[0].n })
}
r.post('/posts/:id/like', wrap((req, res) => togglePost('likes', req, res, 'liked')))
r.post('/posts/:id/save', wrap((req, res) => togglePost('saves', req, res, 'saved')))

r.get('/posts/:id/comments', wrap(async (req, res) => {
  const { rows } = await pool.query(
    `SELECT c.id, c.body, c.created_at, c.user_id, u.name AS author_name, u.handle AS author_handle, u.avatar_url AS author_avatar
     FROM comments c JOIN users u ON u.id = c.user_id WHERE c.post_id=$1 ORDER BY c.created_at ASC LIMIT 200`, [req.params.id])
  res.json(rows)
}))
r.post('/posts/:id/comments', wrap(async (req, res) => {
  const ex = await pool.query('SELECT 1 FROM posts WHERE id=$1', [req.params.id])
  if (!ex.rowCount) throw new HttpError(404, 'introuvable')
  const body = str(req.body?.body, { field: 'commentaire', min: 1, max: 1000 })
  const { rows } = await pool.query('INSERT INTO comments (post_id,user_id,body) VALUES ($1,$2,$3) RETURNING id, body, created_at, user_id', [req.params.id, req.user.id, body])
  res.status(201).json({ ...rows[0], author_name: req.user.name, author_handle: req.user.handle, author_avatar: req.user.avatar_url })
}))
r.delete('/posts/:id/comments/:cid', wrap(async (req, res) => {
  const del = await pool.query(
    `DELETE FROM comments c USING posts p
     WHERE c.id=$1 AND c.post_id=$2 AND p.id=c.post_id AND (c.user_id=$3 OR p.user_id=$3)`,
    [req.params.cid, req.params.id, req.user.id])
  if (!del.rowCount) throw new HttpError(404, 'introuvable')
  res.json({ ok: true })
}))

// ─────────────── Artistes ───────────────
const ARTIST_COLS = `
  u.id, u.name, u.handle, u.bio, u.avatar_url, u.created_at,
  (SELECT count(*) FROM posts p WHERE p.user_id = u.id)::int AS posts_count,
  (SELECT count(*) FROM works w WHERE w.user_id = u.id AND w.is_published)::int AS works_count,
  (SELECT count(*) FROM follows f WHERE f.followed_id = u.id)::int AS followers,
  (SELECT count(*) FROM follows f WHERE f.follower_id = u.id)::int AS following,
  EXISTS (SELECT 1 FROM follows f WHERE f.follower_id = $1 AND f.followed_id = u.id) AS is_following`

r.get('/artists', wrap(async (req, res) => {
  const params = [req.user.id]
  let where = 'TRUE'
  if (req.query.q) { params.push(likePattern(String(req.query.q).slice(0, 80))); where = '(u.name ILIKE $2 OR u.handle ILIKE $2)' }
  const { limit, offset } = paging(req.query)
  const { rows } = await pool.query(`SELECT ${ARTIST_COLS} FROM users u WHERE ${where} ORDER BY u.created_at DESC LIMIT ${limit} OFFSET ${offset}`, params)
  res.json(rows)
}))

r.get('/artists/:id', wrap(async (req, res) => {
  const { rows } = await pool.query(`SELECT ${ARTIST_COLS} FROM users u WHERE u.id = $2`, [req.user.id, req.params.id])
  if (!rows[0]) throw new HttpError(404, 'introuvable')
  res.json(rows[0])
}))

r.post('/artists/:id/follow', wrap(async (req, res) => {
  if (String(req.params.id) === String(req.user.id)) throw new HttpError(400, 'vous ne pouvez pas vous suivre vous-même')
  const ex = await pool.query('SELECT 1 FROM users WHERE id=$1', [req.params.id])
  if (!ex.rowCount) throw new HttpError(404, 'introuvable')
  const del = await pool.query('DELETE FROM follows WHERE follower_id=$1 AND followed_id=$2', [req.user.id, req.params.id])
  if (!del.rowCount) await pool.query('INSERT INTO follows (follower_id, followed_id) VALUES ($1,$2) ON CONFLICT DO NOTHING', [req.user.id, req.params.id])
  const { rows } = await pool.query('SELECT count(*)::int AS n FROM follows WHERE followed_id=$1', [req.params.id])
  res.json({ following: !del.rowCount, followers: rows[0].n })
}))

// ─────────────── Écrits (poèmes, textes, livres) ───────────────
r.use('/works', works)
r.use('/chapters', chapters)

export default r
