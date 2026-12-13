import { Router } from 'express'
import { pool } from '../db/pool.js'
import { wrap, HttpError } from '../utils/http.js'

// Chat avec l'équipe : le message est copié dans le groupe Telegram de l'équipe (SUPPORT_CHAT_ID) ;
// l'équipe répond en « Répondre » à ce message, et la réponse apparaît ici (voir bot/bot.js).
const r = Router()
export const SUBJECTS = ['Question', 'Problème technique', 'Publication', 'Mon compte', 'Suggestion', 'Autre']
const MESSAGE_MAX = 1000
const PER_HOUR = 20
const COLS = `id::text AS id, message AS body, from_team AS "fromTeam", subject, created_at AS "createdAt"`

async function forward(text) {
  const chat = process.env.SUPPORT_CHAT_ID
  const token = process.env.BOT_TOKEN
  if (!chat || !token) return null
  try {
    const root = process.env.TELEGRAM_API_ROOT || 'https://api.telegram.org'
    const resp = await fetch(`${root}/bot${token}/sendMessage`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ chat_id: chat, text }) })
    if (!resp.ok) { console.error('Support : envoi au groupe refusé', resp.status); return null }
    return (await resp.json()).result?.message_id ?? null
  } catch { return null }
}

// Mon fil de discussion avec l'équipe (100 derniers messages, du plus ancien au plus récent).
r.get('/thread', wrap(async (req, res) => {
  const { rows } = await pool.query(`SELECT * FROM (SELECT ${COLS} FROM support_messages WHERE user_id = $1 ORDER BY id DESC LIMIT 100) t ORDER BY id::bigint ASC`, [req.user.id])
  res.json({ items: rows })
}))

r.post('/', wrap(async (req, res) => {
  const u = req.user
  const subject = SUBJECTS.includes(req.body?.subject) ? req.body.subject : 'Suivi'
  const message = String(req.body?.message ?? '').trim().slice(0, MESSAGE_MAX)
  if (message.length < 2) throw new HttpError(400, 'Message trop court')
  const { rows: [{ n }] } = await pool.query(
    `SELECT count(*)::int AS n FROM support_messages WHERE user_id = $1 AND NOT from_team AND created_at > now() - interval '1 hour'`, [u.id])
  if (n >= PER_HOUR) throw new HttpError(429, 'Trop de messages, réessayez plus tard')
  const who = u.handle || u.name
  const groupId = await forward(`📩 ${subject}\nDe : ${who} (id ${u.id})\n\n${message}\n\n↩️ Répondez en « Répondre » à ce message.`)
  const { rows: [row] } = await pool.query(
    `INSERT INTO support_messages (user_id, subject, message, from_team, group_msg_id) VALUES ($1,$2,$3,false,$4) RETURNING ${COLS}`, [u.id, subject, message, groupId])
  res.status(201).json(row)
}))

export default r
