import { Router } from 'express'
import { pool } from '../db/pool.js'
import { wrap, HttpError, idParam } from '../utils/http.js'
import { toggle } from '../lib/interactions.js'

export const social = Router()
social.get('/capabilities', (_req, res) => res.json({ replies: true, commentLikes: true, reposts: true }))

export const comments = Router()
comments.param('id', idParam)
comments.post('/:id/like', wrap(async (req, res) => {
  const work = Number(req.params.id) >= 1e12 // voir schema.sql
  // Un commentaire d'un écrit dépublié n'est pas accessible aux autres
  const { rowCount } = await pool.query(
    work
      ? 'SELECT 1 FROM work_comments c JOIN works w ON w.id = c.work_id WHERE c.id = $1 AND (w.is_published OR w.user_id = $2)'
      : 'SELECT 1 FROM comments c WHERE c.id = $1 AND $2::bigint IS NOT NULL',
    [req.params.id, req.user.id])
  if (!rowCount) throw new HttpError(404, 'introuvable')
  const t = await toggle(work ? 'work_comment_likes' : 'comment_likes', 'comment_id', req.params.id, req.user.id)
  res.json({ liked: t.on, count: t.count })
}))
