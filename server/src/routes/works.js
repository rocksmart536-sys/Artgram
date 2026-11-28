import { Router } from 'express'
import { pool } from '../db/pool.js'
import { wrap, HttpError, idParam, str, UUID_RE, likePattern, paging } from '../utils/http.js'
import {
  KINDS, GENRES, FONTS, PRESETS, ALIGNS, LIMITS, MAX_FILES_PER_WORK, MAX_DOC_MB, MAX_IMAGE_MB,
  IMAGE_MIMES, DOC_FORMATS, cleanTheme,
} from '../config/writing.js'

const r = Router()
r.param('id', idParam)
r.param('cid', idParam)

// Colonnes d'une carte (liste). $1 = id de l'utilisateur courant.
const CARD = `
  w.id, w.user_id, w.kind, w.title, w.genre, w.theme, w.is_completed, w.is_published, w.views, w.created_at, w.updated_at,
  CASE WHEN w.kind = 'book' THEN left(w.synopsis, 280) ELSE left(w.content, 280) END AS excerpt,
  CASE WHEN w.cover_file_id IS NULL THEN NULL ELSE '/api/files/' || w.cover_file_id END AS cover_url,
  u.name AS author_name, u.handle AS author_handle, u.avatar_url AS author_avatar,
  (SELECT count(*) FROM work_likes x WHERE x.work_id = w.id)::int AS likes,
  (SELECT count(*) FROM work_comments x WHERE x.work_id = w.id)::int AS comments,
  (SELECT count(*) FROM chapters x WHERE x.work_id = w.id)::int AS chapters_count,
  EXISTS (SELECT 1 FROM work_likes x WHERE x.work_id = w.id AND x.user_id = $1) AS liked,
  EXISTS (SELECT 1 FROM work_saves x WHERE x.work_id = w.id AND x.user_id = $1) AS saved`

// Charge un écrit visible par l'utilisateur (publié, ou à lui) ; sinon 404.
async function visibleWork(id, userId) {
  const { rows } = await pool.query(
    `SELECT ${CARD} FROM works w JOIN users u ON u.id = w.user_id WHERE w.id = $2 AND (w.is_published OR w.user_id = $1)`,
    [userId, id])
  if (!rows[0]) throw new HttpError(404, 'introuvable')
  return rows[0]
}
async function ownWork(id, userId) {
  const { rows } = await pool.query('SELECT * FROM works WHERE id = $1', [id])
  if (!rows[0]) throw new HttpError(404, 'introuvable')
  if (String(rows[0].user_id) !== String(userId)) throw new HttpError(403, 'interdit')
  return rows[0]
}

// Vérifie qu'un fichier uploadé appartient à l'utilisateur et a le bon type.
async function ownFile(db, fileId, userId, kind) {
  if (typeof fileId !== 'string' || !UUID_RE.test(fileId)) throw new HttpError(400, 'fichier invalide')
  const { rows } = await db.query('SELECT id, mime, name, size FROM files WHERE id = $1 AND user_id = $2', [fileId, userId])
  const f = rows[0]
  if (!f) throw new HttpError(400, 'fichier introuvable (envoyez-le d’abord via POST /api/files)')
  if (kind === 'image' && !IMAGE_MIMES.includes(f.mime)) throw new HttpError(400, 'la couverture doit être une image')
  if (kind === 'doc' && !DOC_FORMATS[f.mime]) throw new HttpError(400, 'format non accepté (PDF, EPUB, DOCX, TXT)')
  return f
}

async function cleanFiles(db, list, userId) {
  if (list == null) return null
  if (!Array.isArray(list) || list.length > MAX_FILES_PER_WORK) throw new HttpError(400, `maximum ${MAX_FILES_PER_WORK} fichiers`)
  const seen = new Set()
  const out = []
  for (const item of list) {
    const id = typeof item === 'string' ? item : item?.file_id
    if (seen.has(id)) continue
    seen.add(id)
    const f = await ownFile(db, id, userId, 'doc')
    out.push({ file_id: f.id, format: DOC_FORMATS[f.mime], label: str(item?.label ?? '', { field: 'label', max: 60 }) })
  }
  return out
}

function checkGenre(g) {
  if (g == null || g === '') return null
  if (!GENRES.includes(g)) throw new HttpError(400, 'genre invalide')
  return g
}

// ─────────────── Métadonnées pour le formulaire ───────────────
r.get('/meta', (_req, res) => res.json({
  kinds: KINDS, genres: GENRES, fonts: FONTS, aligns: ALIGNS, presets: PRESETS, limits: { ...LIMITS, docMb: MAX_DOC_MB, imageMb: MAX_IMAGE_MB, files: MAX_FILES_PER_WORK },
}))

// ─────────────── Liste / recherche ───────────────
// ?kind=poem|text|book  ?genre=  ?q=  ?user=me|<id>  ?saved=1  ?sort=recent|popular  ?limit= ?offset=
r.get('/', wrap(async (req, res) => {
  const { kind, genre, q, user, saved, sort } = req.query
  const params = [req.user.id]
  const where = ['(w.is_published OR w.user_id = $1)']
  const add = v => { params.push(v); return '$' + params.length }
  if (kind) { if (!KINDS.includes(kind)) throw new HttpError(400, 'kind invalide'); where.push(`w.kind = ${add(kind)}`) }
  if (genre) where.push(`w.genre = ${add(String(genre))}`)
  if (q) { const p = add(likePattern(String(q).slice(0, 80))); where.push(`(w.title ILIKE ${p} OR u.name ILIKE ${p} OR u.handle ILIKE ${p})`) }
  if (user) {
    if (user !== 'me' && !/^\d{1,15}$/.test(user)) throw new HttpError(400, 'user invalide')
    where.push(`w.user_id = ${user === 'me' ? '$1' : add(user)}`)
  }
  if (saved === '1') where.push('EXISTS (SELECT 1 FROM work_saves s WHERE s.work_id = w.id AND s.user_id = $1)')
  const { limit, offset } = paging(req.query)
  const order = sort === 'popular' ? 'likes DESC, w.views DESC, w.created_at DESC' : 'w.created_at DESC'
  const { rows } = await pool.query(
    `SELECT ${CARD} FROM works w JOIN users u ON u.id = w.user_id
     WHERE ${where.join(' AND ')} ORDER BY ${order} LIMIT ${limit} OFFSET ${offset}`, params)
  res.json(rows)
}))

// ─────────────── Détail ───────────────
r.get('/:id', wrap(async (req, res) => {
  const work = await visibleWork(req.params.id, req.user.id)
  const { rows: full } = await pool.query('SELECT synopsis, content FROM works WHERE id = $1', [work.id])
  const { rows: chapters } = await pool.query(
    'SELECT id, position, title, created_at FROM chapters WHERE work_id = $1 ORDER BY position, id', [work.id])
  const { rows: files } = await pool.query(
    `SELECT f.id, wf.format, wf.label, f.name, f.size, '/api/files/' || f.id AS url
     FROM work_files wf JOIN files f ON f.id = wf.file_id WHERE wf.work_id = $1 ORDER BY wf.format`, [work.id])
  if (String(work.user_id) !== String(req.user.id)) await pool.query('UPDATE works SET views = views + 1 WHERE id = $1', [work.id])
  res.json({ ...work, ...full[0], chapters, files, is_mine: String(work.user_id) === String(req.user.id) })
}))

// ─────────────── Création ───────────────
r.post('/', wrap(async (req, res) => {
  const b = req.body || {}
  if (!KINDS.includes(b.kind)) throw new HttpError(400, 'kind invalide (poem, text ou book)')
  const title = str(b.title, { field: 'titre', min: 1, max: LIMITS.title })
  const content = b.kind === 'book' ? '' : str(b.content, { field: 'texte', min: 1, max: b.kind === 'poem' ? LIMITS.poem : LIMITS.text, trim: false })
  const synopsis = str(b.synopsis ?? '', { field: 'synopsis', max: LIMITS.synopsis })
  const genre = checkGenre(b.genre)
  const theme = cleanTheme(b.theme)
  const client = await pool.connect()
  try {
    await client.query('BEGIN')
    const cover = b.cover_file_id ? (await ownFile(client, b.cover_file_id, req.user.id, 'image')).id : null
    const files = b.kind === 'book' ? await cleanFiles(client, b.files, req.user.id) : null
    const { rows } = await client.query(
      `INSERT INTO works (user_id,kind,title,synopsis,content,genre,cover_file_id,theme,is_published,is_completed)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) RETURNING id`,
      [req.user.id, b.kind, title, synopsis, content, genre, cover, theme, b.is_published !== false, b.is_completed === true])
    for (const f of files ?? []) {
      await client.query('INSERT INTO work_files (work_id,file_id,format,label) VALUES ($1,$2,$3,$4)', [rows[0].id, f.file_id, f.format, f.label])
    }
    await client.query('COMMIT')
    res.status(201).json({ id: rows[0].id })
  } catch (e) { await client.query('ROLLBACK'); throw e } finally { client.release() }
}))

// ─────────────── Modification (auteur uniquement) ───────────────
r.patch('/:id', wrap(async (req, res) => {
  const cur = await ownWork(req.params.id, req.user.id)
  const b = req.body || {}
  const client = await pool.connect()
  try {
    await client.query('BEGIN')
    const next = {
      title: b.title !== undefined ? str(b.title, { field: 'titre', min: 1, max: LIMITS.title }) : cur.title,
      synopsis: b.synopsis !== undefined ? str(b.synopsis, { field: 'synopsis', max: LIMITS.synopsis }) : cur.synopsis,
      content: cur.content,
      genre: b.genre !== undefined ? checkGenre(b.genre) : cur.genre,
      theme: b.theme !== undefined ? cleanTheme(b.theme) : cur.theme,
      is_published: b.is_published !== undefined ? b.is_published === true : cur.is_published,
      is_completed: b.is_completed !== undefined ? b.is_completed === true : cur.is_completed,
      cover: cur.cover_file_id,
    }
    if (b.content !== undefined && cur.kind !== 'book') {
      next.content = str(b.content, { field: 'texte', min: 1, max: cur.kind === 'poem' ? LIMITS.poem : LIMITS.text, trim: false })
    }
    const orphans = []
    if (b.cover_file_id !== undefined) {
      next.cover = b.cover_file_id ? (await ownFile(client, b.cover_file_id, req.user.id, 'image')).id : null
      if (cur.cover_file_id && cur.cover_file_id !== next.cover) orphans.push(cur.cover_file_id)
    }
    if (b.files !== undefined && cur.kind === 'book') {
      const files = await cleanFiles(client, b.files, req.user.id)
      const { rows: old } = await client.query('SELECT file_id FROM work_files WHERE work_id = $1', [cur.id])
      const keep = new Set(files.map(f => f.file_id))
      orphans.push(...old.map(o => o.file_id).filter(id => !keep.has(id)))
      await client.query('DELETE FROM work_files WHERE work_id = $1', [cur.id])
      for (const f of files) await client.query('INSERT INTO work_files (work_id,file_id,format,label) VALUES ($1,$2,$3,$4)', [cur.id, f.file_id, f.format, f.label])
    }
    await client.query(
      `UPDATE works SET title=$2, synopsis=$3, content=$4, genre=$5, theme=$6, is_published=$7, is_completed=$8, cover_file_id=$9, updated_at=now() WHERE id=$1`,
      [cur.id, next.title, next.synopsis, next.content, next.genre, next.theme, next.is_published, next.is_completed, next.cover])
    if (orphans.length) await client.query('DELETE FROM files WHERE id = ANY($1::uuid[]) AND user_id = $2', [orphans, req.user.id])
    await client.query('COMMIT')
    res.json({ ok: true })
  } catch (e) { await client.query('ROLLBACK'); throw e } finally { client.release() }
}))

// ─────────────── Suppression ───────────────
r.delete('/:id', wrap(async (req, res) => {
  const cur = await ownWork(req.params.id, req.user.id)
  const { rows: wf } = await pool.query('SELECT file_id FROM work_files WHERE work_id = $1', [cur.id])
  const ids = [...wf.map(x => x.file_id), ...(cur.cover_file_id ? [cur.cover_file_id] : [])]
  await pool.query('DELETE FROM works WHERE id = $1', [cur.id])
  if (ids.length) await pool.query('DELETE FROM files WHERE id = ANY($1::uuid[]) AND user_id = $2', [ids, req.user.id])
  res.json({ ok: true })
}))

// ─────────────── Likes / favoris ───────────────
async function toggle(table, req, res, key) {
  await visibleWork(req.params.id, req.user.id)
  const del = await pool.query(`DELETE FROM ${table} WHERE user_id = $1 AND work_id = $2`, [req.user.id, req.params.id])
  if (!del.rowCount) await pool.query(`INSERT INTO ${table} (user_id, work_id) VALUES ($1,$2) ON CONFLICT DO NOTHING`, [req.user.id, req.params.id])
  const { rows } = await pool.query(`SELECT count(*)::int AS n FROM ${table} WHERE work_id = $1`, [req.params.id])
  res.json({ [key]: !del.rowCount, count: rows[0].n })
}
r.post('/:id/like', wrap((req, res) => toggle('work_likes', req, res, 'liked')))
r.post('/:id/save', wrap((req, res) => toggle('work_saves', req, res, 'saved')))

// ─────────────── Commentaires ───────────────
r.get('/:id/comments', wrap(async (req, res) => {
  await visibleWork(req.params.id, req.user.id)
  const { rows } = await pool.query(
    `SELECT c.id, c.body, c.created_at, c.user_id, u.name AS author_name, u.handle AS author_handle, u.avatar_url AS author_avatar
     FROM work_comments c JOIN users u ON u.id = c.user_id WHERE c.work_id = $1 ORDER BY c.created_at ASC LIMIT 200`, [req.params.id])
  res.json(rows)
}))
r.post('/:id/comments', wrap(async (req, res) => {
  await visibleWork(req.params.id, req.user.id)
  const body = str(req.body?.body, { field: 'commentaire', min: 1, max: LIMITS.comment })
  const { rows } = await pool.query('INSERT INTO work_comments (work_id,user_id,body) VALUES ($1,$2,$3) RETURNING id, body, created_at, user_id', [req.params.id, req.user.id, body])
  res.status(201).json({ ...rows[0], author_name: req.user.name, author_handle: req.user.handle, author_avatar: req.user.avatar_url })
}))
r.delete('/:id/comments/:cid', wrap(async (req, res) => {
  // supprimable par son auteur ou par l'auteur de l'écrit
  const del = await pool.query(
    `DELETE FROM work_comments c USING works w
     WHERE c.id = $1 AND c.work_id = $2 AND w.id = c.work_id AND (c.user_id = $3 OR w.user_id = $3)`,
    [req.params.cid, req.params.id, req.user.id])
  if (!del.rowCount) throw new HttpError(404, 'introuvable')
  res.json({ ok: true })
}))

// ─────────────── Chapitres ───────────────
r.post('/:id/chapters', wrap(async (req, res) => {
  const work = await ownWork(req.params.id, req.user.id)
  if (work.kind !== 'book') throw new HttpError(400, 'seuls les livres ont des chapitres')
  const title = str(req.body?.title, { field: 'titre du chapitre', min: 1, max: LIMITS.title })
  const content = str(req.body?.content ?? '', { field: 'texte', max: LIMITS.chapter, trim: false })
  const { rows } = await pool.query(
    `INSERT INTO chapters (work_id,position,title,content)
     VALUES ($1, COALESCE((SELECT max(position) FROM chapters WHERE work_id = $1), 0) + 1, $2, $3) RETURNING id, position`,
    [work.id, title, content])
  await pool.query('UPDATE works SET updated_at = now() WHERE id = $1', [work.id])
  res.status(201).json(rows[0])
}))

export const chapters = Router()
chapters.param('id', idParam)

// Lecture d'un chapitre (avec thème, auteur, chapitres précédent/suivant)
chapters.get('/:id', wrap(async (req, res) => {
  const { rows } = await pool.query('SELECT * FROM chapters WHERE id = $1', [req.params.id])
  const ch = rows[0]
  if (!ch) throw new HttpError(404, 'introuvable')
  const work = await visibleWork(ch.work_id, req.user.id)
  const { rows: nav } = await pool.query(
    `SELECT
       (SELECT id FROM chapters WHERE work_id = $1 AND (position, id) < ($2, $3) ORDER BY position DESC, id DESC LIMIT 1) AS prev_id,
       (SELECT id FROM chapters WHERE work_id = $1 AND (position, id) > ($2, $3) ORDER BY position, id LIMIT 1) AS next_id`,
    [ch.work_id, ch.position, ch.id])
  res.json({ ...ch, ...nav[0], work: { id: work.id, title: work.title, theme: work.theme, author_id: work.user_id, author_name: work.author_name, is_mine: String(work.user_id) === String(req.user.id) } })
}))

async function ownChapter(id, userId) {
  const { rows } = await pool.query(
    'SELECT c.*, w.user_id FROM chapters c JOIN works w ON w.id = c.work_id WHERE c.id = $1', [id])
  if (!rows[0]) throw new HttpError(404, 'introuvable')
  if (String(rows[0].user_id) !== String(userId)) throw new HttpError(403, 'interdit')
  return rows[0]
}
chapters.patch('/:id', wrap(async (req, res) => {
  const cur = await ownChapter(req.params.id, req.user.id)
  const b = req.body || {}
  const title = b.title !== undefined ? str(b.title, { field: 'titre du chapitre', min: 1, max: LIMITS.title }) : cur.title
  const content = b.content !== undefined ? str(b.content, { field: 'texte', max: LIMITS.chapter, trim: false }) : cur.content
  await pool.query('UPDATE chapters SET title=$2, content=$3, updated_at=now() WHERE id=$1', [cur.id, title, content])
  await pool.query('UPDATE works SET updated_at = now() WHERE id = $1', [cur.work_id])
  res.json({ ok: true })
}))
chapters.delete('/:id', wrap(async (req, res) => {
  const cur = await ownChapter(req.params.id, req.user.id)
  await pool.query('DELETE FROM chapters WHERE id = $1', [cur.id])
  res.json({ ok: true })
}))

export default r
