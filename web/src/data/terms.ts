/** Version des conditions auteur. Garder identique à server/src/config/terms.js. */
export const TERMS_VERSION = '2026-12-1'

export type RuleSection = { title: string; items: string[] }

/** Secteurs de publication d'un compte auteur. */
export const SECTORS = [
  { id: 'drawing' as const, title: 'Dessin et manga', hint: 'Dessins, croquis, mangas avec chapitres. Les pages sont des images.' },
  { id: 'writing' as const, title: 'Livres et poèmes', hint: 'Livres chapitre par chapitre (façon Wattpad), poèmes et textes.' },
]

export const AUTHOR_RULES: RuleSection[] = [
  {
    title: 'Création et droits d’auteur',
    items: [
      'Artgram est ouvert à tous les créateurs : dessinateurs, mangakas, écrivains, poètes, tuteurs.',
      'Tu ne publies que ce que tu as créé toi-même (dessin, texte, histoire, vidéo).',
      'Interdit : poster les pages scannées d’un manga, d’un livre ou d’un dessin d’un autre auteur, même avec un lien ou un crédit. C’est du vol, la série est retirée.',
      'Fan-art et fan-fiction acceptés si tu indiques l’œuvre d’origine dans la description et si le travail est bien le tien.',
      'Interdit : recopier un texte, un poème ou un livre d’un autre auteur, ou le traduire sans son accord écrit.',
      'Si un titulaire de droits ou la modération le demande, le contenu est retiré sans préavis. En cas d’abus répété, le compte peut être suspendu.',
    ],
  },
  {
    title: 'Mangas et dessins',
    items: [
      'Une série de manga se publie chapitre par chapitre : un chapitre est une suite de pages (images JPG, PNG, WebP ou GIF).',
      'Taille maximale : 10 Mo par image, 80 pages par chapitre.',
      'Un dessin ou un croquis isolé va dans le Hub : une image, un titre, une catégorie.',
      'Les pages doivent être dans l’ordre de lecture et lisibles sur un téléphone.',
    ],
  },
  {
    title: 'Livres, poèmes et textes',
    items: [
      'Un livre se publie chapitre par chapitre, comme sur Wattpad. Tu peux aussi joindre un PDF, EPUB, DOCX ou TXT (20 Mo max).',
      'Les poèmes et textes courts vont dans le Hub : les lecteurs peuvent les aimer et les commenter.',
      'Tu choisis les couleurs et la police de ton écrit, sans effet sur les autres.',
    ],
  },
  {
    title: 'Publication régulière et notifications',
    items: [
      'Tu peux publier un chapitre tout de suite, le garder en brouillon, ou le programmer (par exemple un chapitre par jour).',
      'Tes abonnés et les lecteurs qui ont mis ta série en bibliothèque sont prévenus à chaque sortie.',
      'Interdit : publier puis supprimer des chapitres, ou publier du contenu vide, pour envoyer des notifications.',
    ],
  },
  {
    title: 'Tutoriels',
    items: [
      'Les tutoriels sont réservés aux auteurs : tu y montres comment dessiner, colorier, écrire…',
      'La vidéo doit être de toi. Envoie-la (MP4 ou WebM, 40 Mo max) ou colle le lien de ta vidéo YouTube.',
      'Un tuto doit enseigner quelque chose : pas de publicité cachée ni de vidéo sans rapport.',
    ],
  },
  {
    title: 'Contenu interdit',
    items: [
      'Propos haineux, racistes, discriminatoires ou appelant à la violence.',
      'Contenu sexuel explicite, ou impliquant des mineurs.',
      'Harcèlement, menaces ou atteinte à la vie privée d’une personne.',
      'Contenu illégal ou qui fait la promotion d’activités illégales.',
    ],
  },
  {
    title: 'Honnêteté',
    items: [
      'Ne te fais pas passer pour un autre auteur ou une autre personne.',
      'Pas de faux comptes ni de likes ou de vues achetés ou automatisés.',
      'Pas de publicité cachée ni de liens dans les titres.',
    ],
  },
  {
    title: 'Responsabilité et retrait',
    items: [
      'Tu restes propriétaire de tes œuvres et responsable de ce que tu publies.',
      'Tu autorises Artgram à les diffuser dans l’application, gratuitement pour les lecteurs.',
      'Artgram peut retirer un contenu ou suspendre un compte qui ne respecte pas ces règles.',
      'Tu peux supprimer tes publications quand tu veux.',
    ],
  },
  {
    title: 'Paiements',
    items: [
      'Aucun paiement n’existe pour le moment.',
      'Si des revenus sont ajoutés plus tard, ces conditions seront mises à jour et tu devras les accepter de nouveau.',
    ],
  },
]

export const APP_RULES: RuleSection[] = [
  {
    title: 'Respect',
    items: [
      'Respecte les autres utilisateurs, y compris dans les commentaires.',
      'Pas de spam, de publicité ni de messages en masse.',
      'Pas d’insultes ni de harcèlement. Un auteur peut supprimer les commentaires sur ses œuvres.',
    ],
  },
  {
    title: 'Compte',
    items: [
      'Ton compte est lié à ton compte Telegram.',
      'Tout le monde peut lire, aimer, commenter et suivre. Publier demande un compte auteur.',
      'Ne partage pas ton accès et ne te connecte pas au nom d’un autre.',
      'Un compte qui enfreint ces règles peut être bloqué ou supprimé.',
    ],
  },
  {
    title: 'Tes informations',
    items: [
      'Artgram utilise ton nom, ton @username et ta photo Telegram pour afficher ton profil.',
      'Tu peux modifier ton nom, ta photo et ta bio à tout moment.',
      'Ces règles peuvent évoluer : la version affichée ici fait foi.',
    ],
  },
]
