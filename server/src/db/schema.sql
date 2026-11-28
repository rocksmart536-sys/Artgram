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

-- À venir : commissions, discussions/messages, notifications, tutoriels
