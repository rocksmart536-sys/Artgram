import { pool } from '../db/pool.js'

/** Bascule un like / favori : renvoie { on, count }. `on` = vrai si l'élément vient d'être ajouté. */
export async function toggle(table, keyCol, id, userId) {
  const del = await pool.query(`DELETE FROM ${table} WHERE user_id = $1 AND ${keyCol} = $2`, [userId, id])
  if (!del.rowCount) await pool.query(`INSERT INTO ${table} (user_id, ${keyCol}) VALUES ($1,$2) ON CONFLICT DO NOTHING`, [userId, id])
  const { rows } = await pool.query(`SELECT count(*)::int AS n FROM ${table} WHERE ${keyCol} = $1`, [id])
  return { on: !del.rowCount, count: rows[0].n }
}

/** Colonnes d'un auteur / commentateur jointes aux listes. */
export const PERSON = `u.name AS author_name, u.handle AS author_handle, u.avatar_url AS author_avatar`
