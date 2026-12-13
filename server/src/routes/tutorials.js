import { Router } from 'express'
import { pool } from '../db/pool.js'
import { requireSector } from '../middleware/auth.js'
import { wrap, HttpError, idParam, str, UUID_RE, likePattern, paging } from '../utils/http.js'
import { LIMITS, TUTORIAL_CATEGORIES, IMAGE_MIMES, VIDEO_MIMES } from '../config/writing.js'
import { toggle } from '../lib/interactions.js'
import { notify, announceToFollowers, short } from '../lib/notify.js'

// Tutoriels vidéo : lecture pour tous, publication réservée aux comptes auteurs (dessin ou écriture).
const r = Router()
r.param('id', idParam)

const COLS = `
  t.id, t.user_id, t.title, t.description, t.category, t.views, t.created_at,
  CASE WHEN t.thumb_file_id IS NULL THEN NULL ELSE '/api/files/' || t.thumb_file_id END AS thumb_url,
  CASE WHEN t.video_file_id IS NOT NULL THEN 'file' ELSE 'youtube' END AS video_type,
  CASE WHEN t.video_file_id IS NOT NULL THEN '/api/files/' || t.video_file_id ELSE NULL END AS video_url_file,
  t.video_url,
  u.name AS author_name, u.handle AS author_handle, u.avatar_url AS author_avatar,
  (SELECT count(*) FROM tutorial_likes l WHERE l.tutorial_id = t.id)::int AS likes,
  EXISTS (SELECT 1 FROM tutorial_likes l WHERE l.tutorial_id = t.id AND l.user_id = $1) AS liked`

// Extrait l'identifiant d'une vidéo YouTube (watch, youtu.be, shorts, embed) ; null si ce n'est pas YouTube.
export function youtubeId(input) {
  try {
    const u = new URL(String(input).trim())
    if (u.protocol !== 'https:') return null
    const host = u.hostname.replace(/^(www|m)\./, '')
    let id = null
    if (host === 'youtu.be') id = u.pathname.slice(1)
    else if (host === 'youtube.com' || host === 'youtube-nocookie.com') {
      id = u.searchParams.get('v') || (/^\/(shorts|embed|live)\/([\w-]{11})/.exec(u.pathname)?.[2] ?? null)
    }
    return id && /^[\w-]{11}$/.test(id) ? id : null
  } catch { return null }
}

const shape = t => ({
  ...t,
  video: t.video_type === 'file' ? { type: 'file', url: t.video_url_file } : { type: 'youtube', id: youtubeId(t.video_url) },
  video_url: undefined, video_url_file: undefined,
})

async function ownFile(fileId, userId, mimes, what) {
  if (typeof fileId !== 'string' || !UUID_RE.test(fileId)) throw new HttpError(400, `${what} invalide`)
  const { rows } = await pool.query('SELECT id, mime FROM files WHERE id = $1 AND user_id = $2', [fileId, userId])
  if (!rows[0] || !mimes.includes(rows[0].mime)) throw new HttpError(400, `${what} introuvable ou format non accepté`)
  return rows[0].id
}

// ?cat= ?q= ?user=me|<id> ?sort=recent|popular
r.get('/', wrap(async (req, res) => {
  const { cat, q, user, sort } = req.query
  const params = [req.user.id]
  const where = ['TRUE']
  const add = v => { params.push(v); return '$' + params.length }
  if (cat && cat !== 'Tout') where.push(`t.category = ${add(String(cat))}`)
  if (q) { const p = add(likePattern(String(q).slice(0, 80))); where.push(`(t.title ILIKE ${p} OR u.name ILIKE ${p})`) }
  if (user) {
    if (user !== 'me' && !/^\d{1,15}$/.test(user)) throw new HttpError(400, 'user invalide')
    where.push(`t.user_id = ${user === 'me' ? '$1' : add(user)}`)
  }
  const { limit, offset } = paging(req.query)
  const order = sort === 'popular' ? 'likes DESC, t.views DESC, t.created_at DESC' : 't.created_at DESC'
  const { rows } = await pool.query(
    `SELECT ${COLS} FROM tutorials t JOIN users u ON u.id = t.user_id WHERE ${where.join(' AND ')} ORDER BY ${order} LIMIT ${limit} OFFSET ${offset}`, params)
  res.json(rows.map(shape))
}))

r.get('/:id', wrap(async (req, res) => {
  const { rows } = await pool.query(`SELECT ${COLS} FROM tutorials t JOIN users u ON u.id = t.user_id WHERE t.id = $2`, [req.user.id, req.params.id])
  const t = rows[0]
  if (!t) throw new HttpError(404, 'introuvable')
  const mine = String(t.user_id) === String(req.user.id)
  if (!mine) await pool.query('UPDATE tutorials SET views = views + 1 WHERE id = $1', [t.id])
  res.json({ ...shape(t), views: t.views + (mine ? 0 : 1), is_mine: mine })
}))

// { title, description?, category?, video_file_id | video_link (YouTube), thumb_file_id? }
r.post('/', requireSector('any'), wrap(async (req, res) => {
  const b = req.body || {}
  const title = str(b.title, { field: 'titre', min: 1, max: LIMITS.title })
  const description = str(b.description ?? '', { field: 'description', max: LIMITS.tutorial })
  const category = b.category ? str(b.category, { field: 'catégorie', max: 40 }) : null
  if (category && !TUTORIAL_CATEGORIES.includes(category)) throw new HttpError(400, 'catégorie invalide')
  let videoFile = null, videoUrl = null
  if (b.video_file_id) videoFile = await ownFile(b.video_file_id, req.user.id, VIDEO_MIMES, 'vidéo')
  else if (b.video_link) {
    const id = youtubeId(b.video_link)
    if (!id) throw new HttpError(400, 'Lien YouTube invalide (exemple : https://youtu.be/…)')
    videoUrl = `https://www.youtube.com/watch?v=${id}`
  } else throw new HttpError(400, 'Ajoutez une vidéo ou un lien YouTube.')
  const thumb = b.thumb_file_id ? await ownFile(b.thumb_file_id, req.user.id, IMAGE_MIMES, 'miniature') : null
  const { rows } = await pool.query(
    `INSERT INTO tutorials (user_id,title,description,category,video_file_id,video_url,thumb_file_id) VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING id`,
    [req.user.id, title, description, category, videoFile, videoUrl, thumb])
  announceToFollowers(req.user.id, {
    kind: 'tutorial', link: `/tuto/${rows[0].id}`, title: `Nouveau tuto de ${short(req.user.name, 40)}`, body: `« ${short(title, 80)} »`,
    telegram: `🎓 ${short(req.user.name, 40)} a publié un tuto : « ${short(title, 80)} »`, label: 'Voir le tuto',
  })
  res.status(201).json({ id: rows[0].id })
}))

r.delete('/:id', wrap(async (req, res) => {
  const { rows } = await pool.query('DELETE FROM tutorials WHERE id = $1 AND user_id = $2 RETURNING video_file_id, thumb_file_id', [req.params.id, req.user.id])
  if (!rows[0]) throw new HttpError(404, 'introuvable')
  const ids = [rows[0].video_file_id, rows[0].thumb_file_id].filter(Boolean)
  if (ids.length) await pool.query('DELETE FROM files WHERE id = ANY($1::uuid[]) AND user_id = $2', [ids, req.user.id])
  res.json({ ok: true })
}))

r.post('/:id/like', wrap(async (req, res) => {
  const { rows } = await pool.query('SELECT user_id, title FROM tutorials WHERE id = $1', [req.params.id])
  if (!rows[0]) throw new HttpError(404, 'introuvable')
  const t = await toggle('tutorial_likes', 'tutorial_id', req.params.id, req.user.id)
  if (t.on) await notify({ userId: rows[0].user_id, actorId: req.user.id, kind: 'like', link: `/tuto/${req.params.id}`, dedupe: true,
    title: `${short(req.user.name, 40)} a aimé votre tuto`, body: `« ${short(rows[0].title, 80)} »`, telegram: `❤️ ${short(req.user.name, 40)} a aimé votre tuto « ${short(rows[0].title, 60)} »`, label: 'Voir' })
  res.json({ liked: t.on, count: t.count })
}))

export default r
