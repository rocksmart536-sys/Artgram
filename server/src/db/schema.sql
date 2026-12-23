CREATE TABLE IF NOT EXISTS users (
  id          BIGSERIAL PRIMARY KEY,
  telegram_id BIGINT UNIQUE NOT NULL,
  name        TEXT NOT NULL,
  handle      TEXT,
  bio         TEXT DEFAULT '',
  avatar_url  TEXT,
  created_at  TIMESTAMPTZ DEFAULT now()
);
-- Dernier nom reçu de Telegram : permet de savoir si l'utilisateur a personnalisé son nom
ALTER TABLE users ADD COLUMN IF NOT EXISTS tg_name TEXT;

CREATE TABLE IF NOT EXISTS posts (
  id         BIGSERIAL PRIMARY KEY,
  user_id    BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title      TEXT NOT NULL,
  caption    TEXT DEFAULT '',
  category   TEXT,
  image_url  TEXT NOT NULL,
  ratio      TEXT DEFAULT '1/1',
  created_at TIMESTAMPTZ DEFAULT now()
);
CREATE TABLE IF NOT EXISTS likes (
  user_id BIGINT REFERENCES users(id) ON DELETE CASCADE,
  post_id BIGINT REFERENCES posts(id) ON DELETE CASCADE,
  PRIMARY KEY (user_id, post_id)
);
CREATE TABLE IF NOT EXISTS comments (
  id         BIGSERIAL PRIMARY KEY,
  post_id    BIGINT NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
  user_id    BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  body       TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT now()
);
CREATE TABLE IF NOT EXISTS follows (
  follower_id BIGINT REFERENCES users(id) ON DELETE CASCADE,
  followed_id BIGINT REFERENCES users(id) ON DELETE CASCADE,
  PRIMARY KEY (follower_id, followed_id)
);

-- ───────────── Fichiers uploadés (images, couvertures, PDF/EPUB…) ─────────────
-- Stockés dans PostgreSQL pour fonctionner sur Railway sans service externe.
-- Servis par GET /api/files/:id (voir server/src/routes/files.js).
CREATE TABLE IF NOT EXISTS files (
  id         UUID PRIMARY KEY,
  user_id    BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  mime       TEXT NOT NULL,
  name       TEXT NOT NULL,
  size       INTEGER NOT NULL,
  data       BYTEA NOT NULL,
  created_at TIMESTAMPTZ DEFAULT now()
);
CREATE INDEX IF NOT EXISTS files_user_idx ON files (user_id);

-- ───────────── Favoris sur les dessins ─────────────
CREATE TABLE IF NOT EXISTS saves (
  user_id BIGINT REFERENCES users(id) ON DELETE CASCADE,
  post_id BIGINT REFERENCES posts(id) ON DELETE CASCADE,
  PRIMARY KEY (user_id, post_id)
);

-- ───────────── Écrits : poèmes, textes, livres ─────────────
-- kind = 'poem' | 'text' | 'book'
--   poem / text : le texte est dans works.content
--   book        : chapitres écrits dans l'app (table chapters) et/ou fichiers joints (table work_files : PDF, EPUB…)
-- theme = couleurs / police choisies par l'auteur : {bg, bg2?, fg, accent, font, align, preset?}
CREATE TABLE IF NOT EXISTS works (
  id            BIGSERIAL PRIMARY KEY,
  user_id       BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  kind          TEXT NOT NULL CHECK (kind IN ('poem','text','book')),
  title         TEXT NOT NULL,
  synopsis      TEXT NOT NULL DEFAULT '',
  content       TEXT NOT NULL DEFAULT '',
  genre         TEXT,
  cover_file_id UUID REFERENCES files(id) ON DELETE SET NULL,
  theme         JSONB NOT NULL DEFAULT '{}'::jsonb,
  is_published  BOOLEAN NOT NULL DEFAULT true,
  is_completed  BOOLEAN NOT NULL DEFAULT false,
  views         INTEGER NOT NULL DEFAULT 0,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS works_created_idx ON works (created_at DESC);
CREATE INDEX IF NOT EXISTS works_user_idx ON works (user_id);

CREATE TABLE IF NOT EXISTS work_files (
  work_id BIGINT NOT NULL REFERENCES works(id) ON DELETE CASCADE,
  file_id UUID   NOT NULL REFERENCES files(id) ON DELETE CASCADE,
  format  TEXT   NOT NULL,           -- pdf | epub | docx | txt
  label   TEXT   NOT NULL DEFAULT '',
  PRIMARY KEY (work_id, file_id)
);

CREATE TABLE IF NOT EXISTS chapters (
  id         BIGSERIAL PRIMARY KEY,
  work_id    BIGINT NOT NULL REFERENCES works(id) ON DELETE CASCADE,
  position   INTEGER NOT NULL,
  title      TEXT NOT NULL,
  content    TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS chapters_work_idx ON chapters (work_id, position);

CREATE TABLE IF NOT EXISTS work_likes (
  user_id BIGINT REFERENCES users(id) ON DELETE CASCADE,
  work_id BIGINT REFERENCES works(id) ON DELETE CASCADE,
  PRIMARY KEY (user_id, work_id)
);
CREATE TABLE IF NOT EXISTS work_saves (
  user_id BIGINT REFERENCES users(id) ON DELETE CASCADE,
  work_id BIGINT REFERENCES works(id) ON DELETE CASCADE,
  PRIMARY KEY (user_id, work_id)
);
CREATE TABLE IF NOT EXISTS work_comments (
  id         BIGSERIAL PRIMARY KEY,
  work_id    BIGINT NOT NULL REFERENCES works(id) ON DELETE CASCADE,
  user_id    BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  body       TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS work_comments_idx ON work_comments (work_id, created_at);


-- ═══════════════ Restructuration : comptes lecteur / auteur, séries, tutos, notifications ═══════════════

-- ───────────── Types de compte ─────────────
-- Tout le monde est lecteur (voir, liker, commenter, suivre). Un compte auteur publie dans un ou deux secteurs :
--   author_drawing : dessins, croquis, mangas   |   author_writing : livres, poèmes, textes
-- Les tutoriels sont réservés aux auteurs (n'importe quel secteur).
ALTER TABLE users ADD COLUMN IF NOT EXISTS author_drawing BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE users ADD COLUMN IF NOT EXISTS author_writing BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE users ADD COLUMN IF NOT EXISTS author_since   TIMESTAMPTZ;
ALTER TABLE users ADD COLUMN IF NOT EXISTS terms_version  TEXT;
ALTER TABLE users ADD COLUMN IF NOT EXISTS welcomed_at    TIMESTAMPTZ;
-- Choix de notifications (tout est activé par défaut)
ALTER TABLE users ADD COLUMN IF NOT EXISTS notif_new      BOOLEAN NOT NULL DEFAULT true;  -- nouveaux chapitres / publications des auteurs suivis
ALTER TABLE users ADD COLUMN IF NOT EXISTS notif_activity BOOLEAN NOT NULL DEFAULT true;  -- likes, commentaires, abonnés
ALTER TABLE users ADD COLUMN IF NOT EXISTS notif_push     BOOLEAN NOT NULL DEFAULT true;  -- en plus, un message Telegram du bot

-- Les comptes qui avaient déjà publié avant cette version deviennent auteurs (sans conditions à re-signer)
UPDATE users u SET author_drawing = true, author_since = COALESCE(author_since, now())
  WHERE NOT author_drawing AND EXISTS (SELECT 1 FROM posts p WHERE p.user_id = u.id);
UPDATE users u SET author_writing = true, author_since = COALESCE(author_since, now())
  WHERE NOT author_writing AND EXISTS (SELECT 1 FROM works w WHERE w.user_id = u.id);

-- ───────────── Séries : mangas et livres ─────────────
-- kind = 'manga' | 'book' → série à chapitres ; 'poem' | 'text' → pièce unique (page Hub)
ALTER TABLE works DROP CONSTRAINT IF EXISTS works_kind_check;
ALTER TABLE works ADD CONSTRAINT works_kind_check CHECK (kind IN ('poem','text','book','manga'));

-- Chapitres : publiés tout de suite, en brouillon, ou programmés (un chapitre par jour…)
ALTER TABLE chapters ADD COLUMN IF NOT EXISTS is_published BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE chapters ADD COLUMN IF NOT EXISTS publish_at   TIMESTAMPTZ;           -- date de sortie programmée
ALTER TABLE chapters ADD COLUMN IF NOT EXISTS published_at TIMESTAMPTZ DEFAULT now();
ALTER TABLE chapters ADD COLUMN IF NOT EXISTS views        INTEGER NOT NULL DEFAULT 0;
CREATE INDEX IF NOT EXISTS chapters_pub_idx ON chapters (is_published, published_at DESC);
CREATE INDEX IF NOT EXISTS chapters_due_idx ON chapters (publish_at) WHERE NOT is_published AND publish_at IS NOT NULL;

-- Pages d'un chapitre de manga (images dans l'ordre de lecture)
CREATE TABLE IF NOT EXISTS chapter_pages (
  chapter_id BIGINT NOT NULL REFERENCES chapters(id) ON DELETE CASCADE,
  position   INTEGER NOT NULL,
  file_id    UUID NOT NULL REFERENCES files(id) ON DELETE CASCADE,
  PRIMARY KEY (chapter_id, position)
);

CREATE TABLE IF NOT EXISTS chapter_likes (
  user_id    BIGINT REFERENCES users(id) ON DELETE CASCADE,
  chapter_id BIGINT REFERENCES chapters(id) ON DELETE CASCADE,
  PRIMARY KEY (user_id, chapter_id)
);

-- ───────────── Tutoriels (réservés aux auteurs) ─────────────
-- La vidéo est soit un fichier envoyé (mp4 / webm), soit un lien YouTube.
CREATE TABLE IF NOT EXISTS tutorials (
  id            BIGSERIAL PRIMARY KEY,
  user_id       BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title         TEXT NOT NULL,
  description   TEXT NOT NULL DEFAULT '',
  category      TEXT,
  video_file_id UUID REFERENCES files(id) ON DELETE SET NULL,
  video_url     TEXT,
  thumb_file_id UUID REFERENCES files(id) ON DELETE SET NULL,
  views         INTEGER NOT NULL DEFAULT 0,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (video_file_id IS NOT NULL OR video_url IS NOT NULL)
);
CREATE INDEX IF NOT EXISTS tutorials_created_idx ON tutorials (created_at DESC);
CREATE INDEX IF NOT EXISTS tutorials_user_idx ON tutorials (user_id);
CREATE TABLE IF NOT EXISTS tutorial_likes (
  user_id     BIGINT REFERENCES users(id) ON DELETE CASCADE,
  tutorial_id BIGINT REFERENCES tutorials(id) ON DELETE CASCADE,
  PRIMARY KEY (user_id, tutorial_id)
);

-- ───────────── Notifications ─────────────
-- kind : chapter | work | post | tutorial | like | comment | follow | support
-- link : écran de l'app à ouvrir (ex. /serie/12/lire/40)
CREATE TABLE IF NOT EXISTS notifications (
  id         BIGSERIAL PRIMARY KEY,
  user_id    BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  actor_id   BIGINT REFERENCES users(id) ON DELETE CASCADE,
  kind       TEXT NOT NULL,
  link       TEXT,
  title      TEXT NOT NULL,
  body       TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  read_at    TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS notifications_user_idx ON notifications (user_id, created_at DESC);

-- ───────────── Service (chat avec l'équipe) ─────────────
CREATE TABLE IF NOT EXISTS support_messages (
  id           BIGSERIAL PRIMARY KEY,
  user_id      BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  subject      TEXT NOT NULL DEFAULT 'Question',
  message      TEXT NOT NULL,
  from_team    BOOLEAN NOT NULL DEFAULT false,
  group_msg_id BIGINT,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS support_messages_thread_idx ON support_messages (user_id, id DESC);

-- ═══════════════ Détails professionnels des histoires et des chapitres ═══════════════
-- Fiche de l'histoire (comme Wattpad) : tags, langue, public, droits
ALTER TABLE works ADD COLUMN IF NOT EXISTS tags      TEXT[]  NOT NULL DEFAULT '{}';
ALTER TABLE works ADD COLUMN IF NOT EXISTS language  TEXT    NOT NULL DEFAULT 'fr';
ALTER TABLE works ADD COLUMN IF NOT EXISTS mature    BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE works ADD COLUMN IF NOT EXISTS copyright TEXT    NOT NULL DEFAULT 'all_rights';  -- all_rights | cc
-- Chapitre : note de l'auteur (affichée sous le chapitre), miniature, nombre de mots (livres)
ALTER TABLE chapters ADD COLUMN IF NOT EXISTS author_note   TEXT    NOT NULL DEFAULT '';
ALTER TABLE chapters ADD COLUMN IF NOT EXISTS thumb_file_id UUID REFERENCES files(id) ON DELETE SET NULL;
ALTER TABLE chapters ADD COLUMN IF NOT EXISTS word_count    INTEGER NOT NULL DEFAULT 0;
UPDATE chapters SET word_count = COALESCE(array_length(regexp_split_to_array(trim(content), '\s+'), 1), 0)
  WHERE word_count = 0 AND length(trim(content)) > 0;

-- ═══════════════ Social : réponses, likes de commentaires, republications, vues ═══════════════
-- Les identifiants des commentaires d'écrits commencent à 10^12 : ainsi /api/comments/:id/like
-- désigne un seul commentaire, qu'il vienne d'un dessin (comments) ou d'un écrit (work_comments).
UPDATE work_comments SET id = id + 1000000000000 WHERE id < 1000000000000;
SELECT setval(pg_get_serial_sequence('work_comments','id'), GREATEST((SELECT COALESCE(max(id),0) FROM work_comments), 1000000000000));
ALTER TABLE comments      ADD COLUMN IF NOT EXISTS parent_id BIGINT REFERENCES comments(id) ON DELETE CASCADE;
ALTER TABLE work_comments ADD COLUMN IF NOT EXISTS parent_id BIGINT REFERENCES work_comments(id) ON DELETE CASCADE;
CREATE TABLE IF NOT EXISTS comment_likes (
  user_id    BIGINT REFERENCES users(id) ON DELETE CASCADE,
  comment_id BIGINT REFERENCES comments(id) ON DELETE CASCADE,
  PRIMARY KEY (user_id, comment_id)
);
CREATE TABLE IF NOT EXISTS work_comment_likes (
  user_id    BIGINT REFERENCES users(id) ON DELETE CASCADE,
  comment_id BIGINT REFERENCES work_comments(id) ON DELETE CASCADE,
  PRIMARY KEY (user_id, comment_id)
);
CREATE TABLE IF NOT EXISTS reposts (
  user_id    BIGINT REFERENCES users(id) ON DELETE CASCADE,
  post_id    BIGINT REFERENCES posts(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, post_id)
);
-- Une vue par personne et par dessin
CREATE TABLE IF NOT EXISTS post_views (
  post_id BIGINT REFERENCES posts(id) ON DELETE CASCADE,
  user_id BIGINT REFERENCES users(id) ON DELETE CASCADE,
  PRIMARY KEY (post_id, user_id)
);
