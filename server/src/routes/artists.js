import { Router } from 'express'
import { pool } from '../db/pool.js'
import { wrap, HttpError, idParam, likePattern, paging } from '../utils/http.js'
import { notify, short } from '../lib/notify.js'

const r = Router()
r.param('id', idParam)

// $1 = utilisateur courant
const ARTIST_COLS = `
  u.id, u.name, u.handle, u.bio, u.avatar_url, u.created_at, u.author_drawing, u.author_writing,
  (u.author_drawing OR u.author_writing) AS is_author,
  (SELECT count(*) FROM posts p WHERE p.user_id = u.id)::int AS posts_count,
  (SELECT count(*) FROM works w WHERE w.user_id = u.id AND w.is_published AND w.kind IN ('manga','book')
     AND (EXISTS (SELECT 1 FROM chapters c WHERE c.work_id = w.id AND c.is_published) OR w.user_id = $1))::int AS series_count,
  (SELECT count(*) FROM works w WHERE w.user_id = u.id AND w.is_published AND w.kind IN ('poem','text'))::int AS oneshots_count,
  (SELECT count(*) FROM tutorials t WHERE t.user_id = u.id)::int AS tutorials_count,
  (SELECT count(*) FROM follows f WHERE f.followed_id = u.id)::int AS followers,
  (SELECT count(*) FROM follows f WHERE f.follower_id = u.id)::int AS following,
  EXISTS (SELECT 1 FROM follows f WHERE f.follower_id = $1 AND f.followed_id = u.id) AS is_following`

// ?q= ?sector=drawing|writing ?all=1 (par défaut : seulement les auteurs)
r.get('/', wrap(async (req, res) => {
  const params = [req.user.id]
  const where = []
  if (req.query.all !== '1') where.push('(u.author_drawing OR u.author_writing)')
  if (req.query.sector === 'drawing') where.push('u.author_drawing')
  if (req.query.sector === 'writing') where.push('u.author_writing')
  if (req.query.q) { params.push(likePattern(String(req.query.q).slice(0, 80))); where.push(`(u.name ILIKE $${params.length} OR u.handle ILIKE $${params.length})`) }
  const { limit, offset } = paging(req.query)
  const { rows } = await pool.query(
    `SELECT ${ARTIST_COLS} FROM users u ${where.length ? 'WHERE ' + where.join(' AND ') : ''}
     ORDER BY (SELECT count(*) FROM follows f WHERE f.followed_id = u.id) DESC, u.created_at DESC LIMIT ${limit} OFFSET ${offset}`, params)
  res.json(rows)
}))

r.get('/:id', wrap(async (req, res) => {
  const { rows } = await pool.query(`SELECT ${ARTIST_COLS} FROM users u WHERE u.id = $2`, [req.user.id, req.params.id])
  if (!rows[0]) throw new HttpError(404, 'introuvable')
  res.json(rows[0])
}))

r.post('/:id/follow', wrap(async (req, res) => {
  if (String(req.params.id) === String(req.user.id)) throw new HttpError(400, 'vous ne pouvez pas vous suivre vous-même')
  const ex = await pool.query('SELECT 1 FROM users WHERE id=$1', [req.params.id])
  if (!ex.rowCount) throw new HttpError(404, 'introuvable')
  const del = await pool.query('DELETE FROM follows WHERE follower_id=$1 AND followed_id=$2', [req.user.id, req.params.id])
  if (!del.rowCount) await pool.query('INSERT INTO follows (follower_id, followed_id) VALUES ($1,$2) ON CONFLICT DO NOTHING', [req.user.id, req.params.id])
  const { rows } = await pool.query('SELECT count(*)::int AS n FROM follows WHERE followed_id=$1', [req.params.id])
  if (!del.rowCount) await notify({ userId: req.params.id, actorId: req.user.id, kind: 'follow', link: `/artiste/${req.user.id}`, dedupe: true,
    title: `${short(req.user.name, 40)} vous suit`, telegram: `👤 ${short(req.user.name, 40)} s’est abonné à vous.`, label: 'Voir le profil' })
  res.json({ following: !del.rowCount, followers: rows[0].n })
}))

export default r
