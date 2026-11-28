# Artrgram

Mini-application Telegram pour artistes, dessinateurs et illustrateurs : publier ses oeuvres, recevoir des likes et des commentaires, s'abonner aux pages des artistes.

Stack prevue : Node.js + Express, grammY (bot Telegram), PostgreSQL sur Railway, React + Vite (Telegram Mini App), stockage d'images (Cloudinary ou S3/R2).

## Structure

artrgram/
├── server/            API Express + bot Telegram
│   └── src/
│       ├── config/        variables d'environnement, constantes
│       ├── db/            pool pg, migrations SQL, seed
│       ├── routes/        routes /api/*
│       ├── controllers/   logique des handlers
│       ├── middleware/    auth, upload, rate-limit, erreurs
│       ├── services/      stockage, fil, notifications, moderation
│       ├── bot/           commandes et menu du bot
│       └── utils/
├── web/               Mini App (React + Vite)
│   └── src/ pages, components, hooks, api, styles
├── docs/              architecture, base de donnees, API, roadmap
├── .env.example
├── railway.json
└── package.json


## Écrits (poèmes, textes, livres)

Onglet **Écrits** : en plus des dessins, les artistes publient des poèmes, textes et livres (façon Wattpad).

- **Poème / texte** : texte libre, image d'illustration facultative.
- **Livre** : couverture, synopsis, genre, chapitres écrits dans l'app, et/ou fichiers joints **PDF / EPUB / DOCX / TXT (20 Mo max chacun)**. Statut « terminé / en cours ».
- **Thèmes** : 7 thèmes prêts à l'emploi + couleurs personnalisées (fond, texte, accent, dégradé), 5 polices, alignement. Appliqués à l'affichage et au lecteur.
- Likes, favoris, commentaires, brouillons, recherche par genre / auteur.

### API (toutes sous `/api`, header `x-init-data` Telegram)
| Route | Rôle |
|---|---|
| `POST /files` (multipart `file`) · `GET /files/:id` (public) | upload images (10 Mo) et documents (20 Mo), stockés dans PostgreSQL |
| `GET /works/meta` | genres, thèmes, polices, limites |
| `GET /works?kind=&genre=&q=&user=me\|id&saved=1&sort=popular` | liste |
| `POST /works` · `GET/PATCH/DELETE /works/:id` | CRUD d'un écrit |
| `POST /works/:id/chapters` · `GET/PATCH/DELETE /chapters/:id` | chapitres |
| `POST /works/:id/like` · `/save` · `GET/POST /works/:id/comments` | interactions |
| `/posts`, `/posts/:id/like·save·comments`, `/artists`, `/artists/:id/follow`, `PATCH /me` | dessins, profils, abonnements |

### Développement local
`server/.env` : `DATABASE_URL`, `BOT_TOKEN`, `WEBAPP_URL`. Hors Telegram : ajouter `DEV_AUTH=1` côté serveur et `VITE_DEV_USER=1` (dans `web/.env.local`) côté front.
`npm run install:all && npm run migrate`, puis `npm run dev:server` et `npm run dev:web`.

Pas encore branché au back-end : commissions, discussions, notifications, tutoriels (restent en données fictives dans `web/src/data.ts`), ainsi que le fil de dessins (l'API existe).
