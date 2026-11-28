// Client de l'API Artgram. L'authentification passe par Telegram.WebApp.initData (header x-init-data).
declare global {
  interface Window { Telegram?: { WebApp?: { initData: string; ready(): void; expand(): void; openLink?(url: string): void } } }
}

export type Theme = { bg: string; bg2?: string; fg: string; accent: string; font: string; align: 'left' | 'center' | 'right'; preset?: string }
export type Kind = 'poem' | 'text' | 'book'
export type WorkFile = { id: string; format: string; label: string; name: string; size: number; url: string }
export type Work = {
  id: number; user_id: number; kind: Kind; title: string; genre: string | null; theme: Theme
  is_completed: boolean; is_published: boolean; views: number; created_at: string; updated_at: string
  excerpt: string; cover_url: string | null
  author_name: string; author_handle: string | null; author_avatar: string | null
  likes: number; comments: number; chapters_count: number; liked: boolean; saved: boolean
}
export type ChapterRef = { id: number; position: number; title: string; created_at: string }
export type WorkDetail = Work & { synopsis: string; content: string; chapters: ChapterRef[]; files: WorkFile[]; is_mine: boolean }
export type Chapter = {
  id: number; work_id: number; position: number; title: string; content: string; prev_id: number | null; next_id: number | null
  work: { id: number; title: string; theme: Theme; author_id: number; author_name: string; is_mine: boolean }
}
export type Comment = { id: number; body: string; created_at: string; user_id: number; author_name: string; author_handle: string | null; author_avatar: string | null }
export type Meta = {
  kinds: Kind[]; genres: string[]; fonts: { key: string; label: string }[]; aligns: string[]; presets: (Theme & { key: string; label: string })[]
  limits: { title: number; synopsis: number; poem: number; text: number; chapter: number; comment: number; docMb: number; imageMb: number; files: number }
}
export type Uploaded = { id: string; url: string; mime: string; name: string; size: number; format: string }
export type Artist = { id: number; name: string; handle: string | null; bio: string; avatar_url: string | null; posts_count: number; works_count: number; followers: number; following: number; is_following: boolean }

export type Me = { id: number; name: string; handle: string | null; bio: string; avatar_url: string | null }
export type Post = {
  id: number; user_id: number; title: string; caption: string; category: string | null; image_url: string; ratio: string; created_at: string
  artist_name: string; handle: string | null; avatar_url: string | null; likes: number; comments: number; liked: boolean; saved: boolean
}

export class ApiError extends Error { constructor(public status: number, message: string) { super(message) } }

function headers(json: boolean): Record<string, string> {
  const h: Record<string, string> = { 'x-init-data': window.Telegram?.WebApp?.initData ?? '' }
  const dev = import.meta.env.VITE_DEV_USER // dev local hors Telegram (avec DEV_AUTH=1 côté serveur)
  if (dev) h['x-dev-user'] = String(dev)
  if (json) h['content-type'] = 'application/json'
  return h
}

async function req<T>(path: string, method = 'GET', body?: unknown): Promise<T> {
  const isForm = body instanceof FormData
  const res = await fetch('/api' + path, { method, headers: headers(!!body && !isForm), body: body ? (isForm ? body : JSON.stringify(body)) : undefined })
  const data = await res.json().catch(() => null)
  if (!res.ok) throw new ApiError(res.status, data?.error ?? 'Erreur réseau')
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
}

export const api = {
  meta: () => req<Meta>('/works/meta'),
  works: (f: { kind?: string; genre?: string; q?: string; user?: string | number; saved?: string; sort?: string } = {}) => req<Work[]>('/works' + qs(f)),
  work: (id: string | number) => req<WorkDetail>(`/works/${id}`),
  createWork: (b: WorkInput) => req<{ id: number }>('/works', 'POST', b),
  updateWork: (id: string | number, b: WorkInput) => req<{ ok: true }>(`/works/${id}`, 'PATCH', b),
  deleteWork: (id: string | number) => req<{ ok: true }>(`/works/${id}`, 'DELETE'),
  likeWork: (id: number) => req<{ liked: boolean; count: number }>(`/works/${id}/like`, 'POST'),
  saveWork: (id: number) => req<{ saved: boolean; count: number }>(`/works/${id}/save`, 'POST'),
  comments: (id: number) => req<Comment[]>(`/works/${id}/comments`),
  addComment: (id: number, body: string) => req<Comment>(`/works/${id}/comments`, 'POST', { body }),
  deleteComment: (id: number, cid: number) => req<{ ok: true }>(`/works/${id}/comments/${cid}`, 'DELETE'),
  chapter: (id: string | number) => req<Chapter>(`/chapters/${id}`),
  addChapter: (workId: string | number, b: { title: string; content: string }) => req<{ id: number }>(`/works/${workId}/chapters`, 'POST', b),
  updateChapter: (id: string | number, b: { title?: string; content?: string }) => req<{ ok: true }>(`/chapters/${id}`, 'PATCH', b),
  deleteChapter: (id: string | number) => req<{ ok: true }>(`/chapters/${id}`, 'DELETE'),
  artist: (id: string | number) => req<Artist>(`/artists/${id}`),
  follow: (id: number) => req<{ following: boolean; followers: number }>(`/artists/${id}/follow`, 'POST'),
  me: () => req<Me>('/me'),
  updateMe: (b: { name?: string; bio?: string; avatar_file_id?: string | null }) => req<Me>('/me', 'PATCH', b),
  artists: (q?: string) => req<Artist[]>('/artists' + qs({ q })),
  posts: (f: { cat?: string; q?: string; user?: string | number; saved?: string } = {}) => req<Post[]>('/posts' + qs(f)),
  post: (id: string | number) => req<Post>(`/posts/${id}`),
  createPost: (b: { title: string; caption?: string; category?: string | null; ratio?: string; image_file_id: string }) => req<{ id: number }>('/posts', 'POST', b),
  deletePost: (id: number) => req<{ ok: true }>(`/posts/${id}`, 'DELETE'),
  likePost: (id: number) => req<{ liked: boolean; count: number }>(`/posts/${id}/like`, 'POST'),
  savePost: (id: number) => req<{ saved: boolean; count: number }>(`/posts/${id}/save`, 'POST'),
  postComments: (id: number) => req<Comment[]>(`/posts/${id}/comments`),
  addPostComment: (id: number, body: string) => req<Comment>(`/posts/${id}/comments`, 'POST', { body }),
  deletePostComment: (id: number, cid: number) => req<{ ok: true }>(`/posts/${id}/comments/${cid}`, 'DELETE'),
  upload: (file: File, maxMb: number) => {
    if (file.size > maxMb * 1024 * 1024) return Promise.reject(new ApiError(413, `Fichier trop lourd (max ${maxMb} Mo)`))
    const f = new FormData(); f.append('file', file)
    return req<Uploaded>('/files', 'POST', f)
  },
}

// Ouvre/télécharge un fichier : dans Telegram, openLink ouvre le navigateur externe
export function openFile(url: string, download = false) {
  const full = location.origin + url + (download ? '?download=1' : '')
  const tg = window.Telegram?.WebApp
  if (tg?.openLink) tg.openLink(full); else window.open(full, '_blank', 'noopener')
}
