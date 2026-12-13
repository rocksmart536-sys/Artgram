import { pool } from '../db/pool.js'
import { announceChapter } from './notify.js'

// Publie les chapitres programmés dont la date est arrivée, puis prévient les lecteurs.
// Une passe par minute ; « WHERE … RETURNING » garantit qu'un chapitre n'est annoncé qu'une fois, même avec plusieurs instances.
export async function publishDueChapters() {
  const { rows } = await pool.query(
    `UPDATE chapters SET is_published = true, published_at = now()
     WHERE NOT is_published AND publish_at IS NOT NULL AND publish_at <= now() RETURNING id, work_id`)
  if (rows.length) {
    await pool.query('UPDATE works SET updated_at = now() WHERE id = ANY($1::bigint[])', [rows.map(r => r.work_id)])
    for (const r of rows) announceChapter(r.id)
  }
  return rows.length
}

export function startScheduler() {
  const tick = () => publishDueChapters().catch(e => console.error('scheduler :', e.message))
  tick()
  setInterval(tick, 60_000).unref()
}
