// Client de l'API Artgram. L'authentification passe par Telegram.WebApp.initData (header x-init-data).
import './lib/telegram'
import { t } from './i18n'

export type Theme = { bg: string; bg2?: string; fg: string; accent: string; font: string; align: 'left' | 'center' | 'right'; preset?: string }
/** manga et book = séries à chapitres (page Lire) ; poem et text = pièces uniques (page Hub). */
export type Kind = 'poem' | 'text' | 'book' | 'manga'
export type Sector = 'drawing' | 'writing'

export type Me = {
  id: number; name: string; handle: string | null; bio: string; avatar_url: string | null; created_at: string
  author_drawing: boolean; author_writing: boolean; is_author: boolean; welcomed: boolean
}
export type Artist = {
  id: number; name: string; handle: string | null; bio: string; avatar_url: string | null; created_at: string
  author_drawing: boolean; author_writing: boolean; is_author: boolean
  posts_count: number; series_count: number; oneshots_count: number; tutorials_count: number
  followers: number; following: number; is_following: boolean
}
/** `views`, `reposts` et `reposted` n'existent que quand le serveur les fournit (voir lib/social.ts). */
export type Post = {
  views?: number; reposts?: number; reposted?: boolean
  id: number; user_id: number; title: string; caption: string; category: string | null; image_url: string; ratio: string; created_at: string
  artist_name: string; handle: string | null; avatar_url: string | null; likes: number; comments: number; liked: boolean; saved: boolean
}
export type WorkFile = { id: string; format: string; label: string; name: string; size: number; url: string }
export type Work = {
  id: number; user_id: number; kind: Kind; title: string; genre: string | null; theme: Theme
  is_completed: boolean; is_published: boolean; views: number; created_at: string; updated_at: string
  excerpt: string; cover_url: string | null
  tags: string[]; language: string; mature: boolean; copyright: string
  author_name: string; author_handle: string | null; author_avatar: string | null
  likes: number; comments: number; chapters_count: number; reads: number; last_chapter_at: string | null; liked: boolean; saved: boolean
}
export type ChapterRef = {
  id: number; position: number; title: string; created_at: string; published_at: string | null
  is_published: boolean; publish_at: string | null; views: number; likes: number; pages: number; word_count: number; thumb_url: string | null
}
export type WorkDetail = Work & { synopsis: string; content: string; chapters: ChapterRef[]; files: WorkFile[]; is_mine: boolean }
export type Chapter = {
  id: number; work_id: number; position: number; title: string; content: string; pages: string[]; author_note: string; thumb_url: string | null; word_count: number
  is_published: boolean; publish_at: string | null; views: number; likes: number; liked: boolean
  prev_id: number | null; next_id: number | null
  work: { id: number; title: string; kind: Kind; theme: Theme; author_id: number; author_name: string; is_mine: boolean }
}
export type LatestChapter = {
  id: number; position: number; title: string; published_at: string; views: number
  work_id: number; work_title: string; kind: Kind; genre: string | null; cover_url: string | null; theme: Theme
  author_id: number; author_name: string
}
/** `parent_id`, `likes` et `liked` n'existent que quand le serveur gère les réponses et les likes de commentaires. */
export type Comment = { parent_id?: number | null; likes?: number; liked?: boolean; id: number; body: string; created_at: string; user_id: number; author_name: string; author_handle: string | null; author_avatar: string | null }
export type Tutorial = {
  id: number; user_id: number; title: string; description: string; category: string | null; views: number; created_at: string
  thumb_url: string | null; video: { type: 'file'; url: string } | { type: 'youtube'; id: string | null }
  author_name: string; author_handle: string | null; author_avatar: string | null; likes: number; liked: boolean; is_mine?: boolean
}
export type Meta = {
  kinds: Kind[]; genres: string[]; mangaGenres: string[]; fonts: { key: string; label: string }[]; aligns: string[]
  presets: (Theme & { key: string; label: string })[]; postCategories: string[]; tutorialCategories: string[]
  languages: Record<string, string>; copyrights: Record<string, string>; maxTags: number
  limits: { title: number; synopsis: number; poem: number; text: number; chapter: number; comment: number; tutorial: number; docMb: number; imageMb: number; videoMb: number; files: number; pages: number }
}
export type Uploaded = { id: string; url: string; mime: string; name: string; size: number; format: string }
export type NotifKind = 'chapter' | 'work' | 'post' | 'tutorial' | 'like' | 'comment' | 'follow' | 'support'
export type Notif = { id: string; kind: NotifKind; title: string; body: string; link: string | null; actorId: number | null; createdAt: string; read: boolean }
export type NotifPrefs = { newContent: boolean; activity: boolean; push: boolean }
export type SupportMsg = { id: string; body: string; fromTeam: boolean; subject: string; createdAt: string }

export class ApiError extends Error { constructor(public status: number, message: string, public code?: string) { super(message) } }

function headers(json: boolean): Record<string, string> {
  const h: Record<string, string> = { 'x-init-data': window.Telegram?.WebApp?.initData ?? '' }
  const dev = import.meta.env.VITE_DEV_USER // dev local hors Telegram (avec DEV_AUTH=1 côté serveur)
  if (dev) h['x-dev-user'] = String(dev)
  if (json) h['content-type'] = 'application/json'
  return h
}

export async function req<T>(path: string, method = 'GET', body?: unknown): Promise<T> {
  const isForm = body instanceof FormData
  const res = await fetch('/api' + path, { method, headers: headers(!!body && !isForm), body: body ? (isForm ? body : JSON.stringify(body)) : undefined })
  const data = await res.json().catch(() => null)
  if (!res.ok) throw new ApiError(res.status, data?.error ?? t('err.network'), data?.code)
  return data as T
}

const qs = (o: Record<string, string | number | undefined | null>) => {
  const p = new URLSearchParams()
  for (const [k, v] of Object.entries(o)) if (v !== undefined && v !== null && v !== '') p.set(k, String(v))
  const s = p.toString()
  return s ? '?' + s : ''
}

export type WorkInput = {
  kind?: Kind; title?: string; synopsis?: string; content?: string; genre?: string | null; theme?: Theme
  cover_file_id?: string | null; files?: { file_id: string; label: string }[]; is_published?: boolean; is_completed?: boolean
  tags?: string[]; language?: string; mature?: boolean; copyright?: string
}
export type Publishing = { publish?: 'now' | 'draft' | 'schedule'; publish_at?: string }
export type ChapterInput = Publishing & { title?: string; content?: string; pages?: string[]; author_note?: string; thumb_file_id?: string | null }
export type TutorialInput = { title: string; description?: string; category?: string | null; video_file_id?: string; video_link?: string; thumb_file_id?: string | null }

export const api = {
  meta: () => req<Meta>('/meta'),

  // Compte
  me: () => req<Me>('/me'),
  updateMe: (b: { name?: string; bio?: string; avatar_file_id?: string | null }) => req<Me>('/me', 'PATCH', b),
  becomeAuthor: (sectors: Sector[], terms_version: string) => req<Me>('/me/author', 'POST', { sectors, terms_version }),
  markWelcomed: () => req<{ ok: true }>('/me/welcomed', 'POST'),
  artists: (f: { q?: string; sector?: Sector } = {}) => req<Artist[]>('/artists' + qs(f)),
  artist: (id: string | number) => req<Artist>(`/artists/${id}`),
  follow: (id: number) => req<{ following: boolean; followers: number }>(`/artists/${id}/follow`, 'POST'),

  // Dessins et croquis
  posts: (f: { cat?: string; q?: string; user?: string | number; saved?: string; sort?: string; limit?: number } = {}) => req<Post[]>('/posts' + qs(f)),
  post: (id: string | number) => req<Post>(`/posts/${id}`),
  createPost: (b: { title: string; caption?: string; category?: string | null; ratio?: string; image_file_id: string }) => req<{ id: number }>('/posts', 'POST', b),
  deletePost: (id: number) => req<{ ok: true }>(`/posts/${id}`, 'DELETE'),
  likePost: (id: number) => req<{ liked: boolean; count: number }>(`/posts/${id}/like`, 'POST'),
  savePost: (id: number) => req<{ saved: boolean; count: number }>(`/posts/${id}/save`, 'POST'),
  postComments: (id: number) => req<Comment[]>(`/posts/${id}/comments`),
  addPostComment: (id: number, body: string) => req<Comment>(`/posts/${id}/comments`, 'POST', { body }),
  deletePostComment: (id: number, cid: number) => req<{ ok: true }>(`/posts/${id}/comments/${cid}`, 'DELETE'),

  // Mangas, livres, poèmes, textes
  works: (f: { kind?: string; group?: 'series' | 'oneshot'; genre?: string; tag?: string; q?: string; user?: string | number; saved?: string; sort?: string; limit?: number } = {}) => req<Work[]>('/works' + qs(f)),
  work: (id: string | number) => req<WorkDetail>(`/works/${id}`),
  createWork: (b: WorkInput) => req<{ id: number }>('/works', 'POST', b),
  updateWork: (id: string | number, b: WorkInput) => req<{ ok: true }>(`/works/${id}`, 'PATCH', b),
  deleteWork: (id: string | number) => req<{ ok: true }>(`/works/${id}`, 'DELETE'),
  likeWork: (id: number) => req<{ liked: boolean; count: number }>(`/works/${id}/like`, 'POST'),
  saveWork: (id: number) => req<{ saved: boolean; count: number }>(`/works/${id}/save`, 'POST'),
  comments: (id: number) => req<Comment[]>(`/works/${id}/comments`),
  addComment: (id: number, body: string) => req<Comment>(`/works/${id}/comments`, 'POST', { body }),
  deleteComment: (id: number, cid: number) => req<{ ok: true }>(`/works/${id}/comments/${cid}`, 'DELETE'),

  // Chapitres
  latestChapters: (limit = 12) => req<LatestChapter[]>('/chapters/latest' + qs({ limit })),
  chapter: (id: string | number) => req<Chapter>(`/chapters/${id}`),
  addChapter: (workId: string | number, b: ChapterInput) => req<{ id: number; position: number; is_published: boolean }>(`/works/${workId}/chapters`, 'POST', b),
  reorderChapters: (workId: string | number, ids: number[]) => req<{ ok: true }>(`/works/${workId}/chapters/order`, 'PUT', { ids }),
  updateChapter: (id: string | number, b: ChapterInput) => req<{ ok: true }>(`/chapters/${id}`, 'PATCH', b),
  deleteChapter: (id: string | number) => req<{ ok: true }>(`/chapters/${id}`, 'DELETE'),
  likeChapter: (id: number) => req<{ liked: boolean; count: number }>(`/chapters/${id}/like`, 'POST'),

  // Tutoriels
  tutorials: (f: { cat?: string; q?: string; user?: string | number; sort?: string; limit?: number } = {}) => req<Tutorial[]>('/tutorials' + qs(f)),
  tutorial: (id: string | number) => req<Tutorial>(`/tutorials/${id}`),
  createTutorial: (b: TutorialInput) => req<{ id: number }>('/tutorials', 'POST', b),
  deleteTutorial: (id: number) => req<{ ok: true }>(`/tutorials/${id}`, 'DELETE'),
  likeTutorial: (id: number) => req<{ liked: boolean; count: number }>(`/tutorials/${id}/like`, 'POST'),

  // Notifications et service
  notifications: () => req<{ items: Notif[]; unread: number }>('/notifications'),
  markRead: (ids?: string[]) => req<{ ok: true }>('/notifications/read', 'POST', ids ? { ids } : {}),
  clearNotifications: () => req<{ ok: true }>('/notifications', 'DELETE'),
  notifPrefs: () => req<NotifPrefs>('/notifications/prefs'),
  setNotifPrefs: (b: Partial<NotifPrefs>) => req<NotifPrefs>('/notifications/prefs', 'PUT', b),
  testNotification: () => req<{ sent: boolean }>('/notifications/test', 'POST'),
  supportThread: () => req<{ items: SupportMsg[] }>('/support/thread'),
  sendSupport: (subject: string, message: string) => req<SupportMsg>('/support', 'POST', { subject, message }),

  // Fichiers (images, pages de manga, vidéos, documents)
  upload: (file: File, maxMb: number) => {
    if (file.size > maxMb * 1024 * 1024) return Promise.reject(new ApiError(413, t('err.fileTooBig', { mb: maxMb })))
    const f = new FormData(); f.append('file', file)
    return req<Uploaded>('/files', 'POST', f)
  },
}
