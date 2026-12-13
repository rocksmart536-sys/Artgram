import { pool } from '../db/pool.js'

// Type de notification → choix de l'utilisateur qui l'autorise (null = toujours affichée)
const KINDS = {
  chapter: 'notif_new',
  work: 'notif_new',
  post: 'notif_new',
  tutorial: 'notif_new',
  like: 'notif_activity',
  comment: 'notif_activity',
  follow: 'notif_activity',
  support: null,
}

export const short = (t, n) => ([...String(t)].length > n ? `${[...String(t)].slice(0, n - 1).join('')}…` : String(t))
const sleep = ms => new Promise(r => setTimeout(r, ms))

/** Adresse de la mini app. */
export const webAppUrl = () => process.env.WEBAPP_URL || (process.env.RAILWAY_PUBLIC_DOMAIN ? `https://${process.env.RAILWAY_PUBLIC_DOMAIN}` : null)

/**
 * Message du bot Telegram avec un bouton qui ouvre la mini app sur le bon écran (?go=/serie/12/lire/40).
 * Échoue sans bruit : si la personne n'a jamais démarré le bot ou l'a bloqué, Telegram refuse (403).
 */
export async function sendTelegram(chatId, text, link) {
  const token = process.env.BOT_TOKEN
  if (!token) return false
  const url = webAppUrl()
  const body = { chat_id: chatId, text }
  if (url && link?.path && /^\/[\w\-/]*$/.test(link.path)) {
    const u = new URL(url)
    u.searchParams.set('go', link.path)
    body.reply_markup = { inline_keyboard: [[{ text: link.label || 'Ouvrir', web_app: { url: u.toString() } }]] }
  }
  try {
    const root = process.env.TELEGRAM_API_ROOT || 'https://api.telegram.org'
    const r = await fetch(`${root}/bot${token}/sendMessage`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
    if (!r.ok && r.status !== 403 && r.status !== 400) console.error('Telegram sendMessage :', r.status)
    return r.ok
  } catch (e) {
    console.error('Telegram sendMessage :', e.message)
    return false
  }
}

/**
 * Crée une notification pour `userId` (liste dans l'app) et, si la personne l'accepte, un message Telegram.
 * Respecte ses choix (Paramètres > Notifications). Ne lève jamais d'erreur : une notification ratée
 * ne doit pas faire échouer un like ou une publication.
 *   dedupe : true = une seule notification de ce type par couple (acteur, lien), contre le spam de likes.
 */
export async function notify({ userId, actorId = null, kind, link = null, title, body = '', telegram, label = 'Ouvrir', dedupe = false }) {
  if (!(kind in KINDS) || String(userId) === String(actorId)) return
  try {
    const col = KINDS[kind]
    const { rows: [u] } = await pool.query(`SELECT telegram_id, ${col ?? 'true'} AS wanted, notif_push AS push FROM users WHERE id = $1`, [userId])
    if (!u?.wanted) return
    const { rowCount } = await pool.query(
      `INSERT INTO notifications (user_id, actor_id, kind, link, title, body)
       SELECT $1::bigint, $2::bigint, $3::text, $4::text, $5::text, $6::text
       WHERE NOT $7::boolean OR NOT EXISTS (
         SELECT 1 FROM notifications n
         WHERE n.user_id = $1::bigint AND n.kind = $3::text AND n.actor_id IS NOT DISTINCT FROM $2::bigint AND n.link IS NOT DISTINCT FROM $4::text)`,
      [userId, actorId, kind, link, title, body, dedupe])
    if (rowCount && u.push && telegram) await sendTelegram(u.telegram_id, telegram, link ? { path: link, label } : null)
  } catch (e) { console.error('notify :', e.message) }
}

/** Notifie plusieurs personnes, par paquets de 20 par seconde (limite d'envoi de Telegram ≈ 30 messages/s). */
export async function notifyMany(userIds, payload) {
  const ids = [...new Set(userIds.map(String))].filter(id => id !== String(payload.actorId))
  for (let i = 0; i < ids.length; i += 20) {
    await Promise.all(ids.slice(i, i + 20).map(userId => notify({ ...payload, userId })))
    if (i + 20 < ids.length) await sleep(1000)
  }
}

/** Abonnés d'un auteur (+ lecteurs qui ont mis la série en favori si workId est donné). */
export async function audienceOf(authorId, workId = null) {
  const { rows } = await pool.query(
    `SELECT follower_id AS id FROM follows WHERE followed_id = $1
     ${workId ? 'UNION SELECT user_id AS id FROM work_saves WHERE work_id = $2' : ''}`,
    workId ? [authorId, workId] : [authorId])
  return rows.map(r => r.id)
}

/** Prévient les lecteurs qu'un chapitre vient de sortir. Lancé en arrière-plan (ne bloque jamais la réponse). */
export function announceChapter(chapterId) {
  void (async () => {
    try {
      const { rows: [c] } = await pool.query(
        `SELECT c.id, c.position, c.title, w.id AS work_id, w.title AS work_title, w.kind, w.user_id AS author_id, u.name AS author_name
         FROM chapters c JOIN works w ON w.id = c.work_id JOIN users u ON u.id = w.user_id
         WHERE c.id = $1 AND c.is_published AND w.is_published`, [chapterId])
      if (!c) return
      const ids = await audienceOf(c.author_id, c.work_id)
      await notifyMany(ids, {
        actorId: c.author_id, kind: 'chapter', link: `/serie/${c.work_id}/lire/${c.id}`,
        title: `Nouveau chapitre : ${short(c.work_title, 50)}`,
        body: `Chapitre ${c.position} · « ${short(c.title, 80)} » vient de sortir.`,
        telegram: `📖 ${short(c.work_title, 60)} : le chapitre ${c.position} « ${short(c.title, 80)} » est disponible.`,
        label: 'Lire le chapitre',
      })
    } catch (e) { console.error('announceChapter :', e.message) }
  })()
}

/** Prévient les abonnés d'un auteur d'une nouvelle publication (dessin, poème, série, tutoriel). */
export function announceToFollowers(authorId, { kind, link, title, body, telegram, label }) {
  void (async () => {
    try {
      const ids = await audienceOf(authorId)
      await notifyMany(ids, { actorId: authorId, kind, link, title, body, telegram, label })
    } catch (e) { console.error('announceToFollowers :', e.message) }
  })()
}
