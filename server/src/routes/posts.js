import { Router } from 'express'
import { pool } from '../db/pool.js'
import { requireSector } from '../middleware/auth.js'
import { wrap, HttpError, idParam, str, UUID_RE, likePattern, paging } from '../utils/http.js'
import { IMAGE_MIMES, POST_CATEGORIES } from '../config/writing.js'
import { toggle } from '../lib/interactions.js'
import { notify, announceToFollowers, short } from '../lib/notify.js'

// Dessins et croquis : une image, des likes, des commentaires (page Hub).
const r = Router()
r.param('id', idParam)
r.param('cid', idParam)

// $1 = utilisateur courant
const POST_COLS = `
  p.*, u.name AS artist_name, u.handle, u.avatar_url,
  (SELECT count(*) FROM likes l WHERE l.post_id = p.id)::int AS likes,
  (SELECT count(*) FROM comments c WHERE c.post_id = p.id)::int AS comments,
  EXISTS (SELECT 1 FROM likes l WHERE l.post_id = p.id AND l.user_id = $1) AS liked,
  EXISTS (SELECT 1 FROM saves s WHERE s.post_id = p.id AND s.user_id = $1) AS saved`

async function imageUrlFromFile(fileId, userId) {
  if (typeof fileId !== 'string' || !UUID_RE.test(fileId)) throw new HttpError(400, 'fichier invalide')
  const { rows } = await pool.query('SELECT id, mime FROM files WHERE id=$1 AND user_id=$2', [fileId, userId])
  if (!rows[0] || !IMAGE_MIMES.includes(rows[0].mime)) throw new HttpError(400, 'image introuvable (envoyez-la d’abord via POST /api/files)')
  return `/api/files/${rows[0].id}`
}

// ?cat= ?q= ?user=me|<id> ?saved=1 ?sort=recent|popular ?limit= ?offset=
r.get('/', wrap(async (req, res) => {
  const { cat, q, user, saved, sort } = req.query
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
  const order = sort === 'popular' ? 'likes DESC, p.created_at DESC' : 'p.created_at DESC'
  const { rows } = await pool.query(
    `SELECT ${POST_COLS} FROM posts p JOIN users u ON u.id = p.user_id
     WHERE ${where.join(' AND ')} ORDER BY ${order} LIMIT ${limit} OFFSET ${offset}`, params)
  res.json(rows)
}))

r.get('/:id', wrap(async (req, res) => {
  const { rows } = await pool.query(`SELECT ${POST_COLS} FROM posts p JOIN users u ON u.id = p.user_id WHERE p.id = $2`, [req.user.id, req.params.id])
  if (!rows[0]) throw new HttpError(404, 'introuvable')
  res.json(rows[0])
}))

// Corps : { title, caption?, category?, ratio?, image_file_id }  — réservé aux auteurs « dessin »
r.post('/', requireSector('drawing'), wrap(async (req, res) => {
  const b = req.body || {}
  const title = str(b.title, { field: 'titre', min: 1, max: 120 })
  const caption = str(b.caption ?? '', { field: 'légende', max: 2000 })
  const category = b.category ? str(b.category, { field: 'catégorie', max: 40 }) : null
  if (category && !POST_CATEGORIES.includes(category)) throw new HttpError(400, 'catégorie invalide')
  const ratio = typeof b.ratio === 'string' && /^\d{1,4}\/\d{1,4}$/.test(b.ratio) ? b.ratio : '1/1'
  let image_url = null
  if (b.image_file_id) image_url = await imageUrlFromFile(b.image_file_id, req.user.id)
  else if (typeof b.image_url === 'string' && b.image_url.startsWith('/api/files/')) image_url = b.image_url.slice(0, 500)
  if (!image_url) throw new HttpError(400, 'image_file_id requis')
  const { rows } = await pool.query(
    `INSERT INTO posts (user_id,title,caption,category,image_url,ratio) VALUES ($1,$2,$3,$4,$5,$6) RETURNING *`,
    [req.user.id, title, caption, category, image_url, ratio])
  announceToFollowers(req.user.id, {
    kind: 'post', link: `/publication/${rows[0].id}`, title: `Nouveau dessin de ${short(req.user.name, 40)}`, body: `« ${short(title, 80)} »`,
    telegram: `🎨 ${short(req.user.name, 40)} vient de publier « ${short(title, 80)} »`, label: 'Voir le dessin',
  })
  res.status(201).json(rows[0])
}))

r.delete('/:id', wrap(async (req, res) => {
  const { rows } = await pool.query('DELETE FROM posts WHERE id=$1 AND user_id=$2 RETURNING image_url', [req.params.id, req.user.id])
  if (!rows[0]) throw new HttpError(404, 'introuvable')
  const m = /^\/api\/files\/([0-9a-f-]{36})$/i.exec(rows[0].image_url || '')
  if (m) await pool.query('DELETE FROM files WHERE id=$1 AND user_id=$2', [m[1], req.user.id])
  res.json({ ok: true })
}))

async function owner(id) {
  const { rows } = await pool.query('SELECT user_id, title FROM posts WHERE id=$1', [id])
  if (!rows[0]) throw new HttpError(404, 'introuvable')
  return rows[0]
}

r.post('/:id/like', wrap(async (req, res) => {
  const post = await owner(req.params.id)
  const t = await toggle('likes', 'post_id', req.params.id, req.user.id)
  if (t.on) await notify({ userId: post.user_id, actorId: req.user.id, kind: 'like', link: `/publication/${req.params.id}`, dedupe: true,
    title: `${short(req.user.name, 40)} a aimé votre dessin`, body: `« ${short(post.title, 80)} »`, telegram: `❤️ ${short(req.user.name, 40)} a aimé « ${short(post.title, 80)} »`, label: 'Voir' })
  res.json({ liked: t.on, count: t.count })
}))
r.post('/:id/save', wrap(async (req, res) => {
  await owner(req.params.id)
  const t = await toggle('saves', 'post_id', req.params.id, req.user.id)
  res.json({ saved: t.on, count: t.count })
}))

r.get('/:id/comments', wrap(async (req, res) => {
  const { rows } = await pool.query(
    `SELECT c.id, c.body, c.created_at, c.user_id, u.name AS author_name, u.handle AS author_handle, u.avatar_url AS author_avatar
     FROM comments c JOIN users u ON u.id = c.user_id WHERE c.post_id=$1 ORDER BY c.created_at ASC LIMIT 200`, [req.params.id])
  res.json(rows)
}))
r.post('/:id/comments', wrap(async (req, res) => {
  const post = await owner(req.params.id)
  const body = str(req.body?.body, { field: 'commentaire', min: 1, max: 1000 })
  const { rows } = await pool.query('INSERT INTO comments (post_id,user_id,body) VALUES ($1,$2,$3) RETURNING id, body, created_at, user_id', [req.params.id, req.user.id, body])
  await notify({ userId: post.user_id, actorId: req.user.id, kind: 'comment', link: `/publication/${req.params.id}`,
    title: `${short(req.user.name, 40)} a commenté votre dessin`, body: short(body, 120), telegram: `💬 ${short(req.user.name, 40)} : ${short(body, 200)}`, label: 'Répondre' })
  res.status(201).json({ ...rows[0], author_name: req.user.name, author_handle: req.user.handle, author_avatar: req.user.avatar_url })
}))
r.delete('/:id/comments/:cid', wrap(async (req, res) => {
  const del = await pool.query(
    `DELETE FROM comments c USING posts p WHERE c.id=$1 AND c.post_id=$2 AND p.id=c.post_id AND (c.user_id=$3 OR p.user_id=$3)`,
    [req.params.cid, req.params.id, req.user.id])
  if (!del.rowCount) throw new HttpError(404, 'introuvable')
  res.json({ ok: true })
}))

export default r
