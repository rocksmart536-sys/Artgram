import { Router } from 'express'
import { pool } from '../db/pool.js'
import { wrap, HttpError } from '../utils/http.js'
import { sendTelegram } from '../lib/notify.js'

const r = Router()
const LIMIT = 50
const KEEP_DAYS = 60
const PREFS = `notif_new AS "newContent", notif_activity AS activity, notif_push AS push`

// Mes notifications (les 50 plus récentes) et le nombre de non lues.
r.get('/', wrap(async (req, res) => {
  await pool.query('DELETE FROM notifications WHERE user_id = $1 AND created_at < now() - make_interval(days => $2)', [req.user.id, KEEP_DAYS])
  const { rows: items } = await pool.query(
    `SELECT id::text AS id, kind, title, body, link, actor_id AS "actorId", created_at AS "createdAt", (read_at IS NOT NULL) AS read
     FROM notifications WHERE user_id = $1 ORDER BY created_at DESC, id DESC LIMIT ${LIMIT}`, [req.user.id])
  const { rows: [{ n }] } = await pool.query('SELECT count(*)::int AS n FROM notifications WHERE user_id = $1 AND read_at IS NULL', [req.user.id])
  res.json({ items, unread: n })
}))

// Marque comme lues : { ids: ["12","13"] }, ou toutes si `ids` est absent.
r.post('/read', wrap(async (req, res) => {
  const ids = Array.isArray(req.body?.ids) ? req.body.ids.filter(x => /^\d{1,18}$/.test(String(x))).slice(0, 100) : null
  await pool.query(
    `UPDATE notifications SET read_at = now() WHERE user_id = $1 AND read_at IS NULL AND ($2::bigint[] IS NULL OR id = ANY($2::bigint[]))`,
    [req.user.id, ids])
  res.json({ ok: true })
}))

r.delete('/', wrap(async (req, res) => {
  await pool.query('DELETE FROM notifications WHERE user_id = $1', [req.user.id])
  res.json({ ok: true })
}))

// Mes choix : { newContent, activity, push }
r.get('/prefs', wrap(async (req, res) => {
  const { rows: [row] } = await pool.query(`SELECT ${PREFS} FROM users WHERE id = $1`, [req.user.id])
  res.json(row)
}))
r.put('/prefs', wrap(async (req, res) => {
  const b = req.body ?? {}
  const cols = { newContent: 'notif_new', activity: 'notif_activity', push: 'notif_push' }
  const sets = []
  const vals = [req.user.id]
  for (const [key, col] of Object.entries(cols)) {
    if (b[key] === undefined) continue
    if (typeof b[key] !== 'boolean') throw new HttpError(400, `${key} invalide`)
    vals.push(b[key])
    sets.push(`${col} = $${vals.length}`)
  }
  if (!sets.length) throw new HttpError(400, 'Rien à modifier')
  const { rows: [row] } = await pool.query(`UPDATE users SET ${sets.join(', ')} WHERE id = $1 RETURNING ${PREFS}`, vals)
  res.json(row)
}))

// Message de test : 3 par heure et par personne (en mémoire, suffisant pour un seul serveur).
const tests = new Map()
r.post('/test', wrap(async (req, res) => {
  const now = Date.now()
  const recent = (tests.get(req.user.id) ?? []).filter(t => now - t < 3_600_000)
  if (recent.length >= 3) throw new HttpError(429, 'Trop d’essais, réessayez plus tard')
  tests.set(req.user.id, [...recent, now])
  const sent = await sendTelegram(req.user.telegram_id, 'Test réussi : vous recevrez ici les nouveaux chapitres et les nouveautés de vos auteurs.', null)
  res.json({ sent })
}))

export default r
