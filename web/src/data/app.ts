export const APP_NAME = 'Artgram'
export const VERSION = '2.0'
/** Lien du bot Telegram (ex. https://t.me/ArtgramAppBot). À définir dans web/.env : VITE_BOT_URL */
export const BOT_URL: string = import.meta.env.VITE_BOT_URL ?? ''

export type Section = 'dessin' | 'poesie'
/** Images de fond de chaque section (dossier web/public/images/bg). Pour en ajouter : déposer le fichier et l'ajouter ici. */
export const BG: Record<Section, string[]> = {
  dessin: [1, 2, 3, 4, 5].map(n => `/images/bg/dessin-${n}.jpg`),
  poesie: [1, 2, 3].map(n => `/images/bg/poesie-${n}.jpg`),
}
export const SECTION_LABEL: Record<Section, string> = { dessin: 'Dessin et manga', poesie: 'Écrits' }

export const FAQ: [string, string][] = [
  ['À quoi sert Artgram ?', 'Artgram est la plateforme des créateurs de manga, de livres et de dessins. On y lit des séries chapitre par chapitre, on publie ses œuvres, on partage dessins et poèmes dans le Hub, et les auteurs publient des tutos vidéo.'],
  ['Comment publier un manga, un dessin ou un livre ?', 'Ouvre l’onglet Profil puis « Devenir auteur » : choisis ton secteur (dessin et manga, livres et poèmes), accepte les conditions, puis ouvre « Mon studio ».'],
  ['Comment publier un chapitre chaque jour ?', 'Dans ton studio, ajoute un chapitre et choisis « Programmer » : indique le jour et l’heure de sortie. Tes lecteurs sont prévenus automatiquement à la sortie.'],
  ['Comment être prévenu des nouveaux chapitres ?', 'Suis l’auteur ou ajoute la série à ta bibliothèque (bouton « Bibliothèque » sur la page de la série). Les notifications se règlent dans Paramètres.'],
  ['Quelle différence entre un compte lecteur et un compte auteur ?', 'Un lecteur lit, like, commente et suit. Un auteur peut en plus publier, dans le secteur dessin et manga, livres et poèmes, ou les deux. Les tutos sont réservés aux auteurs.'],
  ['Comment changer mon nom ou ma bio ?', 'Onglet Profil, puis « Modifier le profil ».'],
]
