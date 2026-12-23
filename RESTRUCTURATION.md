# Artgram — restructuration (à lire d'abord)

Le projet est livré complet : remplace le contenu du dépôt par celui du zip.

## À supprimer du dépôt (remplacés ou retirés)
- web/src/background.ts
- web/src/data.ts
- web/src/pages/Artists.tsx
- web/src/pages/ChapterEditor.tsx
- web/src/pages/Commissions.tsx
- web/src/pages/Messages.tsx
- web/src/pages/NewPost.tsx
- web/src/pages/NewWork.tsx
- web/src/pages/Notifications.tsx
- web/src/pages/Publish.tsx
- web/src/pages/Settings.tsx
- web/src/pages/Work.tsx
- web/src/pages/Writings.tsx
- web/src/styles.css
- web/src/writing.ts
Les pages « Discussions » et « Commissions » n'étaient que des écrans « bientôt disponible » : elles sont retirées.
Le service client (chat avec l'équipe) les remplace dans Paramètres.

## Ce qui change
**Structure (comme Spotigram)** : barre du haut (cloche + paramètres), navigation Accueil · Hub · + · Lire · Tutos · Profil,
écran Paramètres (compte, lecture, apparence, notifications, confidentialité, aide, à propos), Conditions d'utilisation,
Notifications, Service (chat avec l'équipe), message de bienvenue, liens profonds depuis le bot.
Styles séparés : `styles/tokens.css` (couleurs), `app.css`, `panels.css`, `studio.css`. Le style actuel est gardé.

**3 types de compte**
- Lecteur (par défaut) : lit, like, commente, suit, met en bibliothèque.
- Auteur « dessin et manga » : dessins, croquis, mangas.
- Auteur « livres et poèmes » : livres, poèmes, textes. Les deux secteurs peuvent se cumuler.
- Devenir auteur = choix du secteur + acceptation des conditions (`POST /api/me/author`). Les comptes qui avaient déjà publié sont migrés auteurs.
- Les tutos sont réservés aux auteurs.

**Dessin / manga** : un dessin isolé va dans le Hub (likes, commentaires). Un manga est une série avec couverture,
dont chaque chapitre est une suite de pages (80 max, réordonnables), avec vues et likes par chapitre.
**Livres** : séries à chapitres façon Wattpad, texte lu avec les couleurs de l'auteur. **Poèmes et textes** : pièces uniques likables (Hub).
**Chapitres** : publier maintenant, brouillon, ou programmer (un par jour…). Un planificateur publie à l'heure et prévient
les abonnés + les lecteurs qui ont la série en bibliothèque (notification dans l'app + message Telegram, sans doublon).
**Tutos** : vidéo envoyée (MP4/WebM, 40 Mo, lecture progressive) ou lien YouTube.

## Mise en route
1. Copier les fichiers, supprimer ceux de la liste ci-dessus. La base se met à jour seule au démarrage (`npm run migrate`, idempotent).
2. Variables serveur facultatives : `SUPPORT_CHAT_ID` (groupe de l'équipe ; `/id` dans le groupe l'affiche), `WEBAPP_URL`.
3. `web/.env` : `VITE_BOT_URL=https://t.me/VotreBot` pour le bouton « Ouvrir le bot ».
4. Images de fond : `web/src/data/app.ts` (liste `BG`) pointe vers `public/images/bg/`. Les `dessin-N.jpg` et `poesie-N.jpg` existants sont repris.
5. `web/src/data/terms.ts` et `server/src/config/terms.js` portent la même `TERMS_VERSION` : à changer ensemble si les conditions évoluent.

## Vérifié
43 tests d'API sur PostgreSQL réel (rôles, permissions par secteur, chapitres programmés, notifications sans doublon, vidéo Range, nettoyage des fichiers)
et rendu de 16 écrans de l'app contre le serveur. Je n'ai pas pu tester l'interface dans un vrai navigateur ni dans Telegram : regarde la mise en page sur ton téléphone.

---
# Version 2 : éditeur professionnel et nouveau design

**Écriture (livres)** — on écrit directement dans l'app, comme sur Wattpad : titres, sous-titres, gras, italique, citations,
texte centré, séparateurs, aperçu lecteur, compteur de mots et temps de lecture, sauvegarde automatique sur l'appareil
(avec restauration), note de l'auteur sous chaque chapitre. L'import d'un fichier .txt dans l'éditeur reste possible,
ainsi que les fichiers joints (PDF, EPUB, DOCX) sur la fiche du livre.
**Fiche de l'histoire** — tags (#), langue, public adulte (18+), droits d'auteur, genre, statut en cours / terminée.
**Table des matières** (`/studio/serie/:id`) — ordre des chapitres modifiable, état de chacun (publié, programmé, brouillon),
lectures, likes, mots ou pages.
**Mangas** — chaque page est contrôlée : envoi page par page avec état (en attente, envoi, échec avec « Réessayer »),
tri par nom de fichier, déplacer / retirer, largeur et poids affichés, avertissements (largeurs différentes, pages floues ou lourdes),
miniature du chapitre, **aperçu lecteur** exact avant publication (défilement ou page par page).
**Lecture** — mode défilement vertical ou page par page (réglage dans Paramètres), note de l'auteur, tags cliquables.
**Design** — palette sobre (fonds neutres, une seule couleur d'accent douce), boutons arrondis, filtres en pastilles,
cartes régulières, fond d'écran animé désactivé par défaut (réglable). Logo : `web/public/logo.png`, `icon-192.png`, `icon-512.png`.

Nouveaux fichiers serveur : colonnes `tags, language, mature, copyright` (works) et `author_note, thumb_file_id, word_count` (chapters),
route `PUT /api/works/:id/chapters/order`. La migration est idempotente.

---
# Backend : social et traduction
- Réponses et likes de commentaires, republications (compteur), vues uniques.
- Traduction DeepL si `DEEPL_API_KEY` est défini.
- Les commandes et paiements ont été retirés pour le moment.
