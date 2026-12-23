// Commentaires des dessins et des écrits : liste avec likes, réponses sur un seul niveau.
import { pool } from '../db/pool.js'
import { HttpError, str } from '../utils/http.js'
import { notify, short } from './notify.js'

const T = {
  post: { table: 'comments', key: 'post_id', likes: 'comment_likes' },
  work: { table: 'work_comments', key: 'work_id', likes: 'work_comment_likes' },
}

export async function listComments(type, targetId, userId) {
  const c = T[type]
  const { rows } = await pool.query(
    `SELECT c.id, c.parent_id, c.body, c.created_at, c.user_id, u.name AS author_name, u.handle AS author_handle, u.avatar_url AS author_avatar,
       (SELECT count(*) FROM ${c.likes} l WHERE l.comment_id = c.id)::int AS likes,
       EXISTS (SELECT 1 FROM ${c.likes} l WHERE l.comment_id = c.id AND l.user_id = $2) AS liked
     FROM ${c.table} c JOIN users u ON u.id = c.user_id WHERE c.${c.key} = $1 ORDER BY c.created_at, c.id LIMIT 500`,
    [targetId, userId])
  return rows
}

/** Ajoute un commentaire (ou une réponse) et prévient l'auteur de l'œuvre et celui du commentaire visé. */
export async function addComment(type, targetId, user, input, { ownerId, link, title, max }) {
  const c = T[type]
  const body = str(input?.body, { field: 'commentaire', min: 1, max })
  let parent = null
  if (input?.parent_id != null) {
    if (!/^\d{1,15}$/.test(String(input.parent_id))) throw new HttpError(400, 'commentaire parent invalide')
    const { rows } = await pool.query(`SELECT id, parent_id, user_id FROM ${c.table} WHERE id = $1 AND ${c.key} = $2`, [input.parent_id, targetId])
    if (!rows[0]) throw new HttpError(404, 'Le commentaire auquel vous répondez n’existe plus.')
    parent = rows[0]
  }
  const { rows } = await pool.query(
    `INSERT INTO ${c.table} (${c.key}, user_id, body, parent_id) VALUES ($1,$2,$3,$4) RETURNING id, parent_id, body, created_at, user_id`,
    [targetId, user.id, body, parent ? parent.parent_id ?? parent.id : null])
  const base = { actorId: user.id, kind: 'comment', link, body: short(body, 120), telegram: `💬 ${short(user.name, 40)} : ${short(body, 200)}`, label: 'Répondre' }
  if (parent) await notify({ ...base, userId: parent.user_id, title: `${short(user.name, 40)} a répondu à votre commentaire` })
  if (!parent || String(parent.user_id) !== String(ownerId)) await notify({ ...base, userId: ownerId, title })
  return { ...rows[0], likes: 0, liked: false, author_name: user.name, author_handle: user.handle, author_avatar: user.avatar_url }
}
