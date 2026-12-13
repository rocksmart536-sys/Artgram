import crypto from 'crypto'
import { pool } from '../db/pool.js'

// Vérifie la signature de Telegram.WebApp.initData (envoyée dans le header x-init-data)
function verify(initData) {
  const p = new URLSearchParams(initData)
  const hash = p.get('hash')
  if (!hash || !p.get('user')) return null
  p.delete('hash')
  const str = [...p.entries()].map(([k, v]) => `${k}=${v}`).sort().join('\n')
  const secret = crypto.createHmac('sha256', 'WebAppData').update(process.env.BOT_TOKEN).digest()
  const calc = crypto.createHmac('sha256', secret).update(str).digest('hex')
  if (calc.length !== hash.length || !crypto.timingSafeEqual(Buffer.from(calc), Buffer.from(hash))) return null
  return JSON.parse(p.get('user'))
}

export async function auth(req, res, next) {
  try {
    let tg = null
    // Mode développement local (hors Telegram) : DEV_AUTH=1 + header x-dev-user: <telegram_id>
    if (process.env.DEV_AUTH === '1' && process.env.NODE_ENV !== 'production' && req.get('x-dev-user')) {
      const id = Number(req.get('x-dev-user'))
      if (Number.isSafeInteger(id)) tg = { id, first_name: 'Dev ' + id, username: 'dev' + id }
    } else {
      tg = verify(req.get('x-init-data') || '')
    }
    if (!tg) return res.status(401).json({ error: 'unauthorized' })
    // Synchronise le profil avec Telegram à chaque connexion :
    //  - @pseudo : toujours celui de Telegram
    //  - nom : celui de Telegram, sauf si l'utilisateur l'a modifié lui-même dans l'app
    //  - photo : celle de Telegram, sauf si l'utilisateur a envoyé sa propre photo (/api/files/…)
    const name = [tg.first_name, tg.last_name].filter(Boolean).join(' ').slice(0, 60) || 'Artiste'
    const handle = tg.username ? '@' + tg.username : null
    const photo = typeof tg.photo_url === 'string' && /^https:\/\//.test(tg.photo_url) && tg.photo_url.length <= 500 ? tg.photo_url : null
    const { rows } = await pool.query(
      `INSERT INTO users (telegram_id, name, tg_name, handle, avatar_url) VALUES ($1,$2,$2,$3,$4)
       ON CONFLICT (telegram_id) DO UPDATE SET
         name       = CASE WHEN users.tg_name IS NULL OR users.name = users.tg_name THEN EXCLUDED.name ELSE users.name END,
         tg_name    = EXCLUDED.tg_name,
         handle     = EXCLUDED.handle,
         avatar_url = CASE WHEN users.avatar_url LIKE '/api/files/%' THEN users.avatar_url ELSE EXCLUDED.avatar_url END
       RETURNING *`,
      [tg.id, name, handle, photo]
    )
    req.user = rows[0]
    next()
  } catch (e) { next(e) }
}

// Réserve une route aux comptes auteurs.
//   'drawing' : dessins, croquis, mangas   'writing' : livres, poèmes, textes   'any' : n'importe quel secteur (tutoriels)
// Un compte lecteur reçoit 403 + code « author_required » : l'app lui propose alors de devenir auteur.
export const requireSector = sector => (req, res, next) => {
  const u = req.user
  const ok = sector === 'drawing' ? u.author_drawing : sector === 'writing' ? u.author_writing : u.author_drawing || u.author_writing
  if (ok) return next()
  res.status(403).json({ error: 'Il faut un compte auteur pour publier. Devenez auteur depuis votre profil.', code: 'author_required' })
}
