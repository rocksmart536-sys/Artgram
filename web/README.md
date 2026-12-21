# Artgram — Frontend (React + TypeScript + React Router)

```
npm install
npm run dev
```
Ouvrir l'adresse affichée (http://localhost:5173).

- `src/data.ts` : toutes les données fictives. Pour utiliser vos vrais dessins, mettez vos images dans `public/images/` et renseignez `src: '/images/mon-dessin.png'` sur chaque publication, tutoriel, commande ou artiste.
- `src/pages/` : une page par fichier. `src/App.tsx` : routes.
- `src/styles.css` : couleurs (variables `--bg`, `--violet`…) et styles.

## Mise à jour frontend (commandes, anglais, social, fond personnel)

- **Langues** : `src/i18n/` (`fr.ts` = référence, `en.ts`). `const { t } = useT()` puis `t('clé')`. Langue choisie dans Paramètres ou via le bouton FR/EN de la barre du haut, mémorisée dans `localStorage` (`artgram:settings`). Les textes venant du serveur (catégories, genres, notifications) restent dans la langue du serveur.
- **Fond d'écran** : fond uni du thème par défaut. Paramètres > Personnalisation > Fond d'écran : une ou plusieurs images personnelles (8 max), défilement automatique facultatif avec durée réglable, flou réglable indépendant, aperçu avant « Appliquer ». Images stockées sur l'appareil (IndexedDB) par `src/lib/background.ts` ; réglages dans `localStorage` (`artgram:settings`). Éditeur : `components/BackgroundSheet.tsx`, affichage : `components/Background.tsx`.
- **Accueil** : les dessins forment un fil vertical (`PostCard` avec `feed`), styles dans `src/styles/feed.css`.
- **Commandes Telegram Stars** : `src/lib/orders.ts` (types + client d'API + contrat attendu du backend), pages `Orders`, `OrderDetail`, `studio/OrdersStudio`. Tant que le serveur n'implémente pas `/api/orders/*`, l'interface affiche « bientôt disponible ».
- **Social** (réponses, likes de commentaires, republications) : `src/lib/social.ts`. **Traduction des textes** : `src/lib/translate.ts` (fournisseur à brancher). **Téléchargement** : `src/lib/download.ts`.
