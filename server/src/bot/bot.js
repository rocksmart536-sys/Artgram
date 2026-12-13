import { Bot, InlineKeyboard } from 'grammy'
import { pool } from '../db/pool.js'
import { notify } from '../lib/notify.js'

const WELCOME =
  '🎨 Bienvenue sur Artgram !\n\n' +
  'La plateforme des créateurs de manga, de livres et de dessins.\n\n' +
  '📖 Lire : des mangas et des livres, chapitre après chapitre, avec une notification à chaque sortie\n' +
  '🎨 Hub : dessins, croquis et poèmes que chacun peut aimer et commenter\n' +
  '🎓 Tutos : des vidéos pour apprendre à dessiner et à écrire\n' +
  '✍️ Auteur : publie tes mangas et tes livres, gratuitement\n\n' +
  'Appuie sur « Ouvrir Artgram » pour commencer.'

export function startBot() {
  if (!process.env.BOT_TOKEN) return console.warn('BOT_TOKEN absent : bot désactivé')
  const bot = new Bot(process.env.BOT_TOKEN)
  const url = process.env.WEBAPP_URL

  bot.command('start', ctx =>
    ctx.reply(WELCOME, url ? { reply_markup: new InlineKeyboard().webApp('🎨 Ouvrir Artgram', url) } : undefined))

  // ---------- Service de réponse ----------
  // Dans le groupe de l'équipe (SUPPORT_CHAT_ID), « Répondre » à un message 📩 envoie la réponse à l'utilisateur,
  // dans le chat du service de la mini app. /id dans un groupe affiche son identifiant (pour SUPPORT_CHAT_ID).
  bot.command('id', ctx => {
    if (ctx.chat.type === 'private') return
    return ctx.reply(`SUPPORT_CHAT_ID = ${ctx.chat.id}`)
  })

  bot.on('message:text', async (ctx, next) => {
    const group = process.env.SUPPORT_CHAT_ID
    const replied = ctx.message.reply_to_message
    if (!group || String(ctx.chat.id) !== String(group) || !replied || ctx.message.text.startsWith('/')) return next()
    // L'utilisateur est identifié par « (id 123) » dans le message d'origine (envoyé par le bot)
    const m = /\(id (\d{1,18})\)/.exec(replied.text ?? '')
    if (!m || !replied.from?.is_bot) return next()
    const text = ctx.message.text.trim().slice(0, 1000)
    const { rows: [u] } = await pool.query('SELECT id FROM users WHERE id = $1', [m[1]])
    if (!u) return ctx.reply('Utilisateur introuvable.', { reply_parameters: { message_id: ctx.message.message_id } })
    await pool.query(`INSERT INTO support_messages (user_id, subject, message, from_team, group_msg_id) VALUES ($1,'Réponse',$2,true,$3)`, [u.id, text, ctx.message.message_id])
    await notify({
      userId: u.id, kind: 'support', title: 'Réponse du service Artgram',
      body: text.length > 140 ? `${text.slice(0, 139)}…` : text, telegram: `💬 Réponse du service Artgram :\n\n${text}`,
    })
    return ctx.react('👍').catch(() => {})
  })

  bot.catch(err => console.error('Erreur du bot :', err.message))
  bot.start()
}
