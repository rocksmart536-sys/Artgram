export const APP_NAME = 'Artgram'
export const VERSION = '2.0'
/** Lien du bot Telegram (ex. https://t.me/ArtgramAppBot). À définir dans web/.env : VITE_BOT_URL */
export const BOT_URL: string = import.meta.env.VITE_BOT_URL ?? ''

/** Clés des questions/réponses de l'aide (textes dans src/i18n). */
export const FAQ_KEYS = [1, 2, 3, 4, 5, 6] as const
