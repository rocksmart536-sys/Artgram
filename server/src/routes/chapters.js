import { Router } from 'express'
import { pool } from '../db/pool.js'
import { wrap, HttpError, idParam, str, UUID_RE } from '../utils/http.js'
import { LIMITS, LIMITS_EXTRA, MAX_PAGES_PER_CHAPTER, IMAGE_MIMES, countWords } from '../config/writing.js'
import { toggle } from '../lib/interactions.js'
import { notify, announceChapter, short } from '../lib/notify.js'
import { visibleWork } from './works.js'

// Chapitres : texte (livres) ou pages dessinées (mangas). Publiés tout de suite, en brouillon ou programmés.
export const workChapters = Router({ mergeParams: true }) // monté sur /works/:id/chapters
const chapters = Router()
workChapters.param('id', idParam)
chapters.param('id', idParam)

const DAY = 86_400_000

// Lit le mode de publication demandé : { publish: 'now' | 'draft' | 'schedule', publish_at }
// Renvoie null si rien n'est demandé (modification sans changement de statut).
function readPublishing(b, creating) {
  const mode = b.publish ?? (creating ? 'now' : null)
  if (mode == null) return null
  if (mode === 'draft') return { is_published: false, publish_at: null }
  if (mode === 'now') return { is_published: true, publish_at: null }
  if (mode === 'schedule') {
    const d = new Date(b.publish_at)
    if (Number.isNaN(d.getTime())) throw new HttpError(400, 'date de sortie invalide')
    const ms = d.getTime() - Date.now()
    if (ms > 180 * DAY) throw new HttpError(400, 'La date de sortie ne peut pas dépasser 6 mois.')
    if (ms <= 30_000) return { is_published: true, publish_at: null } // date déjà arrivée : on publie
    return { is_published: false, publish_at: d.toISOString() }
  }
  throw new HttpError(400, 'publish doit valoir now, draft ou schedule')
}

async function cleanPages(db, list, userId, exceptChapter = null) {
  if (!Array.isArray(list) || !list.length) throw new HttpError(400, 'Ajoutez au moins une page.')
  if (list.length > MAX_PAGES_PER_CHAPTER) throw new HttpError(400, `maximum ${MAX_PAGES_PER_CHAPTER} pages par chapitre`)
  const ids = list.map(x => (typeof x === 'string' ? x : x?.file_id))
  if (new Set(ids).size !== ids.length) throw new HttpError(400, 'page en double')
  for (const id of ids) if (typeof id !== 'string' || !UUID_RE.test(id)) throw new HttpError(400, 'page invalide')
  const { rows } = await db.query('SELECT id, mime FROM files WHERE id = ANY($1::uuid[]) AND user_id = $2', [ids, userId])
  if (rows.length !== ids.length || rows.some(f => !IMAGE_MIMES.includes(f.mime))) throw new HttpError(400, 'Chaque page doit être une image que vous avez envoyée.')
  // Une image ne peut servir qu'à un seul chapitre : supprimer un chapitre supprime ses pages
  const { rowCount } = await db.query('SELECT 1 FROM chapter_pages WHERE file_id = ANY($1::uuid[]) AND chapter_id IS DISTINCT FROM $2::bigint', [ids, exceptChapter])
  if (rowCount) throw new HttpError(400, 'Une de ces images est déjà utilisée dans un autre chapitre.')
  return ids
}

async function cleanThumb(db, id, userId) {
  if (id == null || id === '') return null
  if (typeof id !== 'string' || !UUID_RE.test(id)) throw new HttpError(400, 'miniature invalide')
  const { rows } = await db.query('SELECT mime FROM files WHERE id = $1 AND user_id = $2', [id, userId])
  if (!rows[0] || !IMAGE_MIMES.includes(rows[0].mime)) throw new HttpError(400, 'miniature introuvable ou format non accepté')
  return id
}

async function ownWork(id, userId) {
  const { rows } = await pool.query('SELECT * FROM works WHERE id = $1', [id])
  if (!rows[0]) throw new HttpError(404, 'introuvable')
  if (String(rows[0].user_id) !== String(userId)) throw new HttpError(403, 'interdit')
  return rows[0]
}

// ─────────────── Créer un chapitre ───────────────
// Livre : { title, content, publish?, publish_at? }   Manga : { title, pages: [file_id…], publish?, publish_at? }
workChapters.post('/', wrap(async (req, res) => {
  const work = await ownWork(req.params.id, req.user.id)
  if (work.kind !== 'book' && work.kind !== 'manga') throw new HttpError(400, 'seuls les livres et les mangas ont des chapitres')
  const b = req.body || {}
  const title = str(b.title, { field: 'titre du chapitre', min: 1, max: LIMITS.title })
  const pub = readPublishing(b, true)
  const content = work.kind === 'book' ? str(b.content ?? '', { field: 'texte', max: LIMITS.chapter, trim: false }) : ''
  if (work.kind === 'book' && pub.is_published !== false && !content.trim()) throw new HttpError(400, 'Le chapitre est vide.')
  const note = str(b.author_note ?? '', { field: 'note de l’auteur', max: LIMITS_EXTRA.note })
  const client = await pool.connect()
  try {
    await client.query('BEGIN')
    const pages = work.kind === 'manga' ? await cleanPages(client, b.pages, req.user.id) : []
    const thumb = work.kind === 'manga' ? await cleanThumb(client, b.thumb_file_id, req.user.id) : null
    const { rows } = await client.query(
      `INSERT INTO chapters (work_id, position, title, content, is_published, publish_at, published_at, author_note, thumb_file_id, word_count)
       VALUES ($1, COALESCE((SELECT max(position) FROM chapters WHERE work_id = $1), 0) + 1, $2, $3, $4, $5, CASE WHEN $4 THEN now() END, $6, $7, $8)
       RETURNING id, position, is_published, publish_at`,
      [work.id, title, content, pub.is_published, pub.publish_at, note, thumb, countWords(content)])
    for (const [i, fid] of pages.entries()) await client.query('INSERT INTO chapter_pages (chapter_id, position, file_id) VALUES ($1,$2,$3)', [rows[0].id, i + 1, fid])
    await client.query('UPDATE works SET updated_at = now() WHERE id = $1', [work.id])
    await client.query('COMMIT')
    if (rows[0].is_published && work.is_published) announceChapter(rows[0].id)
    res.status(201).json(rows[0])
  } catch (e) { await client.query('ROLLBACK'); throw e } finally { client.release() }
}))

// ─────────────── Réordonner les chapitres (table des matières) ───────────────
// PUT /works/:id/chapters/order  { ids: [chapitre, chapitre, …] } : la liste complète, dans le nouvel ordre
workChapters.put('/order', wrap(async (req, res) => {
  const work = await ownWork(req.params.id, req.user.id)
  const ids = Array.isArray(req.body?.ids) ? req.body.ids.map(String) : []
  const { rows } = await pool.query('SELECT id FROM chapters WHERE work_id = $1', [work.id])
  const have = rows.map(r => String(r.id)).sort()
  if (ids.length !== have.length || [...ids].sort().some((v, i) => v !== have[i])) throw new HttpError(400, 'La liste doit contenir tous les chapitres, une seule fois.')
  const client = await pool.connect()
  try {
    await client.query('BEGIN')
    for (const [i, id] of ids.entries()) await client.query('UPDATE chapters SET position = $2 WHERE id = $1 AND work_id = $3', [id, i + 1, work.id])
    await client.query('UPDATE works SET updated_at = now() WHERE id = $1', [work.id])
    await client.query('COMMIT')
    res.json({ ok: true })
  } catch (e) { await client.query('ROLLBACK'); throw e } finally { client.release() }
}))

// ─────────────── Derniers chapitres sortis (accueil) ───────────────
chapters.get('/latest', wrap(async (req, res) => {
  const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 12, 1), 40)
  const { rows } = await pool.query(
    `SELECT c.id, c.position, c.title, c.published_at, c.views, w.id AS work_id, w.title AS work_title, w.kind, w.genre,
            CASE WHEN w.cover_file_id IS NULL THEN NULL ELSE '/api/files/' || w.cover_file_id END AS cover_url, w.theme,
            u.id AS author_id, u.name AS author_name
     FROM chapters c JOIN works w ON w.id = c.work_id JOIN users u ON u.id = w.user_id
     WHERE c.is_published AND w.is_published ORDER BY c.published_at DESC, c.id DESC LIMIT ${limit}`)
  res.json(rows)
}))

// ─────────────── Lire un chapitre ───────────────
chapters.get('/:id', wrap(async (req, res) => {
  const { rows } = await pool.query('SELECT * FROM chapters WHERE id = $1', [req.params.id])
  const ch = rows[0]
  if (!ch) throw new HttpError(404, 'introuvable')
  const work = await visibleWork(ch.work_id, req.user.id)
  const mine = String(work.user_id) === String(req.user.id)
  if (!ch.is_published && !mine) throw new HttpError(404, 'introuvable')
  const { rows: pages } = await pool.query(`SELECT '/api/files/' || file_id AS url FROM chapter_pages WHERE chapter_id = $1 ORDER BY position`, [ch.id])
  const { rows: nav } = await pool.query(
    `SELECT
       (SELECT id FROM chapters WHERE work_id = $1 AND (is_published OR $4::boolean) AND (position, id) < ($2, $3) ORDER BY position DESC, id DESC LIMIT 1) AS prev_id,
       (SELECT id FROM chapters WHERE work_id = $1 AND (is_published OR $4::boolean) AND (position, id) > ($2, $3) ORDER BY position, id LIMIT 1) AS next_id,
       (SELECT count(*) FROM chapter_likes WHERE chapter_id = $3)::int AS likes,
       EXISTS (SELECT 1 FROM chapter_likes WHERE chapter_id = $3 AND user_id = $5) AS liked`,
    [ch.work_id, ch.position, ch.id, mine, req.user.id])
  if (!mine && ch.is_published) await pool.query('UPDATE chapters SET views = views + 1 WHERE id = $1', [ch.id])
  res.json({
    ...ch, thumb_url: ch.thumb_file_id ? '/api/files/' + ch.thumb_file_id : null, thumb_file_id: undefined, views: ch.views + (!mine && ch.is_published ? 1 : 0), ...nav[0], pages: pages.map(p => p.url),
    work: { id: work.id, title: work.title, kind: work.kind, theme: work.theme, author_id: work.user_id, author_name: work.author_name, is_mine: mine },
  })
}))

chapters.post('/:id/like', wrap(async (req, res) => {
  const { rows } = await pool.query(
    `SELECT c.id, c.position, c.title, c.is_published, w.id AS work_id, w.user_id, w.title AS work_title FROM chapters c JOIN works w ON w.id = c.work_id WHERE c.id = $1`, [req.params.id])
  const ch = rows[0]
  if (!ch) throw new HttpError(404, 'introuvable')
  await visibleWork(ch.work_id, req.user.id)
  if (!ch.is_published && String(ch.user_id) !== String(req.user.id)) throw new HttpError(404, 'introuvable')
  const t = await toggle('chapter_likes', 'chapter_id', ch.id, req.user.id)
  if (t.on) await notify({ userId: ch.user_id, actorId: req.user.id, kind: 'like', link: `/serie/${ch.work_id}/lire/${ch.id}`, dedupe: true,
    title: `${short(req.user.name, 40)} a aimé le chapitre ${ch.position}`, body: `« ${short(ch.work_title, 60)} »`, telegram: `❤️ ${short(req.user.name, 40)} a aimé le chapitre ${ch.position} de « ${short(ch.work_title, 60)} »`, label: 'Voir' })
  res.json({ liked: t.on, count: t.count })
}))

async function ownChapter(id, userId) {
  const { rows } = await pool.query('SELECT c.*, w.user_id, w.kind, w.is_published AS work_published FROM chapters c JOIN works w ON w.id = c.work_id WHERE c.id = $1', [id])
  if (!rows[0]) throw new HttpError(404, 'introuvable')
  if (String(rows[0].user_id) !== String(userId)) throw new HttpError(403, 'interdit')
  return rows[0]
}

// ─────────────── Modifier / supprimer (auteur) ───────────────
chapters.patch('/:id', wrap(async (req, res) => {
  const cur = await ownChapter(req.params.id, req.user.id)
  const b = req.body || {}
  const title = b.title !== undefined ? str(b.title, { field: 'titre du chapitre', min: 1, max: LIMITS.title }) : cur.title
  const content = b.content !== undefined && cur.kind === 'book' ? str(b.content, { field: 'texte', max: LIMITS.chapter, trim: false }) : cur.content
  const note = b.author_note !== undefined ? str(b.author_note, { field: 'note de l’auteur', max: LIMITS_EXTRA.note }) : cur.author_note
  const pub = readPublishing(b, false)
  const becomesPublished = !!pub && pub.is_published && !cur.is_published
  const client = await pool.connect()
  try {
    await client.query('BEGIN')
    const orphans = []
    if (cur.kind === 'manga' && b.pages !== undefined) {
      const pages = await cleanPages(client, b.pages, req.user.id, cur.id)
      const { rows: old } = await client.query('SELECT file_id FROM chapter_pages WHERE chapter_id = $1', [cur.id])
      orphans.push(...old.map(o => o.file_id).filter(id => !pages.includes(id)))
      await client.query('DELETE FROM chapter_pages WHERE chapter_id = $1', [cur.id])
      for (const [i, fid] of pages.entries()) await client.query('INSERT INTO chapter_pages (chapter_id, position, file_id) VALUES ($1,$2,$3)', [cur.id, i + 1, fid])
    }
    if (cur.kind === 'book' && pub?.is_published && !content.trim()) throw new HttpError(400, 'Le chapitre est vide.')
    let thumb = cur.thumb_file_id
    if (cur.kind === 'manga' && b.thumb_file_id !== undefined) {
      thumb = await cleanThumb(client, b.thumb_file_id, req.user.id)
      if (cur.thumb_file_id && cur.thumb_file_id !== thumb) orphans.push(cur.thumb_file_id)
    }
    await client.query(
      `UPDATE chapters SET title=$2, content=$3, is_published=$4, publish_at=$5, published_at = CASE WHEN $6 THEN now() ELSE published_at END,
         author_note=$7, thumb_file_id=$8, word_count=$9, updated_at=now() WHERE id=$1`,
      [cur.id, title, content, pub ? pub.is_published : cur.is_published, pub ? pub.publish_at : cur.publish_at, becomesPublished, note, thumb, countWords(content)])
    await client.query('UPDATE works SET updated_at = now() WHERE id = $1', [cur.work_id])
    if (orphans.length) await client.query('DELETE FROM files WHERE id = ANY($1::uuid[]) AND user_id = $2', [orphans, req.user.id])
    await client.query('COMMIT')
    if (becomesPublished && cur.work_published) announceChapter(cur.id)
    res.json({ ok: true })
  } catch (e) { await client.query('ROLLBACK'); throw e } finally { client.release() }
}))

chapters.delete('/:id', wrap(async (req, res) => {
  const cur = await ownChapter(req.params.id, req.user.id)
  const { rows: pg } = await pool.query('SELECT file_id FROM chapter_pages WHERE chapter_id = $1', [cur.id])
  const files = [...pg.map(p => p.file_id), ...(cur.thumb_file_id ? [cur.thumb_file_id] : [])]
  await pool.query('DELETE FROM chapters WHERE id = $1', [cur.id])
  if (files.length) await pool.query('DELETE FROM files WHERE id = ANY($1::uuid[]) AND user_id = $2', [files, req.user.id])
  res.json({ ok: true })
}))

export default chapters
