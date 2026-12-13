import { Router } from 'express'
import { pool } from '../db/pool.js'
import { wrap, HttpError, idParam, str, UUID_RE, likePattern, paging } from '../utils/http.js'
import {
  KINDS, SERIES_KINDS, kindSector, GENRES, MANGA_GENRES, FONTS, PRESETS, ALIGNS, LIMITS, POST_CATEGORIES, TUTORIAL_CATEGORIES,
  MAX_FILES_PER_WORK, MAX_PAGES_PER_CHAPTER, MAX_DOC_MB, MAX_IMAGE_MB, MAX_VIDEO_MB, IMAGE_MIMES, DOC_FORMATS, cleanTheme,
  LANGUAGES, COPYRIGHTS, MAX_TAGS, cleanTags,
} from '../config/writing.js'
import { toggle, PERSON } from '../lib/interactions.js'
import { notify, announceToFollowers, short } from '../lib/notify.js'

// Contenus des deux secteurs :
//   manga, book → séries à chapitres (page « Lire »)      poem, text → pièces uniques (page « Hub »)
const r = Router()
r.param('id', idParam)
r.param('cid', idParam)

// Colonnes d'une carte. $1 = id de l'utilisateur courant.
// chapters_count / reads / last_chapter_at ne comptent que les chapitres publiés.
export const CARD = `
  w.id, w.user_id, w.kind, w.title, w.genre, w.theme, w.tags, w.language, w.mature, w.copyright, w.is_completed, w.is_published, w.views, w.created_at, w.updated_at,
  CASE WHEN w.kind IN ('book','manga') THEN left(w.synopsis, 280) ELSE left(w.content, 280) END AS excerpt,
  CASE WHEN w.cover_file_id IS NULL THEN NULL ELSE '/api/files/' || w.cover_file_id END AS cover_url,
  ${PERSON},
  (SELECT count(*) FROM work_likes x WHERE x.work_id = w.id)::int AS likes,
  (SELECT count(*) FROM work_comments x WHERE x.work_id = w.id)::int AS comments,
  (SELECT count(*) FROM chapters x WHERE x.work_id = w.id AND x.is_published)::int AS chapters_count,
  (SELECT COALESCE(sum(x.views), 0) FROM chapters x WHERE x.work_id = w.id AND x.is_published)::int AS reads,
  (SELECT max(x.published_at) FROM chapters x WHERE x.work_id = w.id AND x.is_published) AS last_chapter_at,
  EXISTS (SELECT 1 FROM work_likes x WHERE x.work_id = w.id AND x.user_id = $1) AS liked,
  EXISTS (SELECT 1 FROM work_saves x WHERE x.work_id = w.id AND x.user_id = $1) AS saved`

// Charge un contenu visible par l'utilisateur (publié, ou à lui) ; sinon 404.
export async function visibleWork(id, userId) {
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

// Un auteur ne publie que dans ses secteurs : dessin → mangas ; écriture → livres, poèmes, textes.
function needSector(user, kind) {
  const ok = kindSector(kind) === 'drawing' ? user.author_drawing : user.author_writing
  if (!ok) throw new HttpError(403, 'Il faut un compte auteur dans ce secteur pour publier ceci. Devenez auteur depuis votre profil.')
}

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

// Fiche de l'histoire (façon Wattpad) : tags, langue, public adulte, droits d'auteur
function readDetails(b) {
  const out = {}
  if (b.tags !== undefined) { try { out.tags = cleanTags(b.tags) } catch { throw new HttpError(400, 'tags invalides') } }
  if (b.language !== undefined) { if (!(b.language in LANGUAGES)) throw new HttpError(400, 'langue invalide'); out.language = b.language }
  if (b.mature !== undefined) out.mature = b.mature === true
  if (b.copyright !== undefined) { if (!(b.copyright in COPYRIGHTS)) throw new HttpError(400, 'droits invalides'); out.copyright = b.copyright }
  return out
}

function checkGenre(g, kind) {
  if (g == null || g === '') return null
  if (!(kind === 'manga' ? MANGA_GENRES : GENRES).includes(g)) throw new HttpError(400, 'genre invalide')
  return g
}

// ─────────────── Métadonnées pour les formulaires ───────────────
export const meta = (_req, res) => res.json({
  kinds: KINDS, genres: GENRES, mangaGenres: MANGA_GENRES, fonts: FONTS, aligns: ALIGNS, presets: PRESETS,
  postCategories: POST_CATEGORIES, tutorialCategories: TUTORIAL_CATEGORIES, languages: LANGUAGES, copyrights: COPYRIGHTS, maxTags: MAX_TAGS,
  limits: { ...LIMITS, docMb: MAX_DOC_MB, imageMb: MAX_IMAGE_MB, videoMb: MAX_VIDEO_MB, files: MAX_FILES_PER_WORK, pages: MAX_PAGES_PER_CHAPTER },
})

// ─────────────── Liste / recherche ───────────────
// ?kind=poem|text|book|manga  ?group=series|oneshot  ?genre=  ?q=  ?user=me|<id>  ?saved=1  ?sort=recent|popular|updated
r.get('/', wrap(async (req, res) => {
  const { kind, group, genre, q, user, saved, sort } = req.query
  const params = [req.user.id]
  const where = ['(w.is_published OR w.user_id = $1)']
  const add = v => { params.push(v); return '$' + params.length }
  if (kind) { if (!KINDS.includes(kind)) throw new HttpError(400, 'kind invalide'); where.push(`w.kind = ${add(kind)}`) }
  if (group === 'series') where.push(`w.kind IN ('book','manga')`)
  if (group === 'oneshot') where.push(`w.kind IN ('poem','text')`)
  // Une série sans aucun chapitre publié n'apparaît pas dans les listes (sauf pour son auteur)
  where.push(`(w.kind IN ('poem','text') OR w.user_id = $1 OR EXISTS (SELECT 1 FROM chapters c WHERE c.work_id = w.id AND c.is_published))`)
  if (genre) where.push(`w.genre = ${add(String(genre))}`)
  if (q) { const p = add(likePattern(String(q).slice(0, 80))); where.push(`(w.title ILIKE ${p} OR u.name ILIKE ${p} OR u.handle ILIKE ${p} OR array_to_string(w.tags, ' ') ILIKE ${p})`) }
  if (req.query.tag) where.push(`${add(String(req.query.tag).toLowerCase().replace(/^#/, ''))} = ANY(w.tags)`)
  if (user) {
    if (user !== 'me' && !/^\d{1,15}$/.test(user)) throw new HttpError(400, 'user invalide')
    where.push(`w.user_id = ${user === 'me' ? '$1' : add(user)}`)
  }
  if (saved === '1') where.push('EXISTS (SELECT 1 FROM work_saves s WHERE s.work_id = w.id AND s.user_id = $1)')
  const { limit, offset } = paging(req.query)
  const order = sort === 'popular' ? 'likes DESC, reads DESC, w.views DESC, w.created_at DESC'
    : sort === 'updated' ? `COALESCE((SELECT max(x.published_at) FROM chapters x WHERE x.work_id = w.id AND x.is_published), w.created_at) DESC` : 'w.created_at DESC'
  const { rows } = await pool.query(
    `SELECT ${CARD} FROM works w JOIN users u ON u.id = w.user_id
     WHERE ${where.join(' AND ')} ORDER BY ${order} LIMIT ${limit} OFFSET ${offset}`, params)
  res.json(rows)
}))

// ─────────────── Détail ───────────────
r.get('/:id', wrap(async (req, res) => {
  const work = await visibleWork(req.params.id, req.user.id)
  const mine = String(work.user_id) === String(req.user.id)
  const { rows: full } = await pool.query('SELECT synopsis, content FROM works WHERE id = $1', [work.id])
  const { rows: chapters } = await pool.query(
    `SELECT c.id, c.position, c.title, c.created_at, c.published_at, c.is_published, c.publish_at, c.views,
            (SELECT count(*) FROM chapter_likes l WHERE l.chapter_id = c.id)::int AS likes,
            (SELECT count(*) FROM chapter_pages p WHERE p.chapter_id = c.id)::int AS pages, c.word_count,
            COALESCE('/api/files/' || c.thumb_file_id, (SELECT '/api/files/' || p.file_id FROM chapter_pages p WHERE p.chapter_id = c.id ORDER BY p.position LIMIT 1)) AS thumb_url
     FROM chapters c WHERE c.work_id = $1 AND (c.is_published OR $2::boolean) ORDER BY c.position, c.id`, [work.id, mine])
  const { rows: files } = await pool.query(
    `SELECT f.id, wf.format, wf.label, f.name, f.size, '/api/files/' || f.id AS url
     FROM work_files wf JOIN files f ON f.id = wf.file_id WHERE wf.work_id = $1 ORDER BY wf.format`, [work.id])
  if (!mine) await pool.query('UPDATE works SET views = views + 1 WHERE id = $1', [work.id])
  res.json({ ...work, ...full[0], chapters, files, is_mine: mine })
}))

// ─────────────── Création ───────────────
r.post('/', wrap(async (req, res) => {
  const b = req.body || {}
  if (!KINDS.includes(b.kind)) throw new HttpError(400, 'kind invalide (poem, text, book ou manga)')
  needSector(req.user, b.kind)
  const series = SERIES_KINDS.includes(b.kind)
  const title = str(b.title, { field: 'titre', min: 1, max: LIMITS.title })
  const content = series ? '' : str(b.content, { field: 'texte', min: 1, max: b.kind === 'poem' ? LIMITS.poem : LIMITS.text, trim: false })
  const synopsis = str(b.synopsis ?? '', { field: 'synopsis', max: LIMITS.synopsis })
  const genre = checkGenre(b.genre, b.kind)
  const theme = cleanTheme(b.theme)
  const published = b.is_published !== false
  const extra = readDetails(b)
  const client = await pool.connect()
  try {
    await client.query('BEGIN')
    const cover = b.cover_file_id ? (await ownFile(client, b.cover_file_id, req.user.id, 'image')).id : null
    const files = b.kind === 'book' ? await cleanFiles(client, b.files, req.user.id) : null
    const { rows } = await client.query(
      `INSERT INTO works (user_id,kind,title,synopsis,content,genre,cover_file_id,theme,is_published,is_completed,tags,language,mature,copyright)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14) RETURNING id`,
      [req.user.id, b.kind, title, synopsis, content, genre, cover, theme, published, b.is_completed === true, extra.tags ?? [], extra.language ?? 'fr', extra.mature ?? false, extra.copyright ?? 'all_rights'])
    for (const f of files ?? []) {
      await client.query('INSERT INTO work_files (work_id,file_id,format,label) VALUES ($1,$2,$3,$4)', [rows[0].id, f.file_id, f.format, f.label])
    }
    await client.query('COMMIT')
    // Les séries sont annoncées à la sortie de leur premier chapitre ; poèmes et textes tout de suite.
    if (!series && published) {
      announceToFollowers(req.user.id, {
        kind: 'work', link: `/ecrit/${rows[0].id}`, title: `${short(req.user.name, 40)} a publié ${b.kind === 'poem' ? 'un poème' : 'un texte'}`,
        body: `« ${short(title, 80)} »`, telegram: `✒️ ${short(req.user.name, 40)} : « ${short(title, 80)} »`, label: 'Lire',
      })
    }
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
      genre: b.genre !== undefined ? checkGenre(b.genre, cur.kind) : cur.genre,
      theme: b.theme !== undefined ? cleanTheme(b.theme) : cur.theme,
      is_published: b.is_published !== undefined ? b.is_published === true : cur.is_published,
      is_completed: b.is_completed !== undefined ? b.is_completed === true : cur.is_completed,
      cover: cur.cover_file_id,
      ...{ tags: cur.tags, language: cur.language, mature: cur.mature, copyright: cur.copyright },
      ...readDetails(b),
    }
    if (b.content !== undefined && !SERIES_KINDS.includes(cur.kind)) {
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
      `UPDATE works SET title=$2, synopsis=$3, content=$4, genre=$5, theme=$6, is_published=$7, is_completed=$8, cover_file_id=$9,
       tags=$10, language=$11, mature=$12, copyright=$13, updated_at=now() WHERE id=$1`,
      [cur.id, next.title, next.synopsis, next.content, next.genre, next.theme, next.is_published, next.is_completed, next.cover, next.tags, next.language, next.mature, next.copyright])
    if (orphans.length) await client.query('DELETE FROM files WHERE id = ANY($1::uuid[]) AND user_id = $2', [orphans, req.user.id])
    await client.query('COMMIT')
    res.json({ ok: true })
  } catch (e) { await client.query('ROLLBACK'); throw e } finally { client.release() }
}))

// ─────────────── Suppression ───────────────
r.delete('/:id', wrap(async (req, res) => {
  const cur = await ownWork(req.params.id, req.user.id)
  const { rows: wf } = await pool.query('SELECT file_id FROM work_files WHERE work_id = $1', [cur.id])
  const { rows: pg } = await pool.query('SELECT p.file_id FROM chapter_pages p JOIN chapters c ON c.id = p.chapter_id WHERE c.work_id = $1', [cur.id])
  const ids = [...wf.map(x => x.file_id), ...pg.map(x => x.file_id), ...(cur.cover_file_id ? [cur.cover_file_id] : [])]
  await pool.query('DELETE FROM works WHERE id = $1', [cur.id])
  if (ids.length) await pool.query('DELETE FROM files WHERE id = ANY($1::uuid[]) AND user_id = $2', [ids, req.user.id])
  res.json({ ok: true })
}))

// ─────────────── Likes / favoris ───────────────
r.post('/:id/like', wrap(async (req, res) => {
  const work = await visibleWork(req.params.id, req.user.id)
  const t = await toggle('work_likes', 'work_id', work.id, req.user.id)
  if (t.on) {
    const link = work.kind === 'poem' || work.kind === 'text' ? `/ecrit/${work.id}` : `/serie/${work.id}`
    await notify({ userId: work.user_id, actorId: req.user.id, kind: 'like', link, dedupe: true,
      title: `${short(req.user.name, 40)} a aimé « ${short(work.title, 50)} »`, telegram: `❤️ ${short(req.user.name, 40)} a aimé « ${short(work.title, 60)} »`, label: 'Voir' })
  }
  res.json({ liked: t.on, count: t.count })
}))
// Favori d'une série = « Ma bibliothèque » : le lecteur est prévenu des nouveaux chapitres.
r.post('/:id/save', wrap(async (req, res) => {
  const work = await visibleWork(req.params.id, req.user.id)
  const t = await toggle('work_saves', 'work_id', work.id, req.user.id)
  res.json({ saved: t.on, count: t.count })
}))

// ─────────────── Commentaires ───────────────
r.get('/:id/comments', wrap(async (req, res) => {
  await visibleWork(req.params.id, req.user.id)
  const { rows } = await pool.query(
    `SELECT c.id, c.body, c.created_at, c.user_id, u.name AS author_name, u.handle AS author_handle, u.avatar_url AS author_avatar
     FROM work_comments c JOIN users u ON u.id = c.user_id WHERE c.work_id = $1 ORDER BY c.created_at ASC LIMIT 200`, [req.params.id])
  res.json(rows)
}))
r.post('/:id/comments', wrap(async (req, res) => {
  const work = await visibleWork(req.params.id, req.user.id)
  const body = str(req.body?.body, { field: 'commentaire', min: 1, max: LIMITS.comment })
  const { rows } = await pool.query('INSERT INTO work_comments (work_id,user_id,body) VALUES ($1,$2,$3) RETURNING id, body, created_at, user_id', [req.params.id, req.user.id, body])
  const link = work.kind === 'poem' || work.kind === 'text' ? `/ecrit/${work.id}` : `/serie/${work.id}`
  await notify({ userId: work.user_id, actorId: req.user.id, kind: 'comment', link,
    title: `${short(req.user.name, 40)} a commenté « ${short(work.title, 50)} »`, body: short(body, 120), telegram: `💬 ${short(req.user.name, 40)} : ${short(body, 200)}`, label: 'Répondre' })
  res.status(201).json({ ...rows[0], author_name: req.user.name, author_handle: req.user.handle, author_avatar: req.user.avatar_url })
}))
r.delete('/:id/comments/:cid', wrap(async (req, res) => {
  const del = await pool.query(
    `DELETE FROM work_comments c USING works w WHERE c.id = $1 AND c.work_id = $2 AND w.id = c.work_id AND (c.user_id = $3 OR w.user_id = $3)`,
    [req.params.cid, req.params.id, req.user.id])
  if (!del.rowCount) throw new HttpError(404, 'introuvable')
  res.json({ ok: true })
}))

export default r
