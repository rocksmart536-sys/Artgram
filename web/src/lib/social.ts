import { useEffect, useState } from 'react'
import { req } from '../api'

/** Interactions sociales avancées : réponses aux commentaires, likes de commentaires, republications.
 *
 *  ⚠ Le serveur actuel ne les gère pas encore. Le frontend vérifie ce qui est disponible (GET /api/social/capabilities)
 *  et n'invente ni compteur ni action : tant qu'une fonction manque, son bouton reste visible mais inactif.
 *  Contrat attendu côté backend :
 *    GET  /api/social/capabilities            → { replies: boolean, commentLikes: boolean, reposts: boolean }
 *    POST /api/posts/:id/comments  { body, parent_id? }  → Comment (avec parent_id)
 *    POST /api/works/:id/comments  { body, parent_id? }  → Comment
 *    POST /api/comments/:id/like              → { liked: boolean, count: number }
 *    POST /api/posts/:id/repost               → { reposted: boolean, count: number }
 *    GET  /api/posts/:id                      → Post avec `views`, `reposts`, `reposted` (le serveur compte les vues)
 *    GET  /api/posts/:id/comments             → Comment[] avec `parent_id`, `likes`, `liked` */
export type SocialCaps = { replies: boolean; commentLikes: boolean; reposts: boolean }
const NONE: SocialCaps = { replies: false, commentLikes: false, reposts: false }

let probe: Promise<SocialCaps> | null = null
const load = () => (probe ??= req<Partial<SocialCaps>>('/social/capabilities').then(r => ({ replies: !!r.replies, commentLikes: !!r.commentLikes, reposts: !!r.reposts })).catch(() => NONE))

export function useSocialCaps(): SocialCaps {
  const [caps, setCaps] = useState<SocialCaps>(NONE)
  useEffect(() => { let live = true; void load().then(c => { if (live) setCaps(c) }); return () => { live = false } }, [])
  return caps
}

export const socialApi = {
  reply: (target: 'work' | 'post', id: number, body: string, parentId: number) => req<import('../api').Comment>(`/${target === 'post' ? 'posts' : 'works'}/${id}/comments`, 'POST', { body, parent_id: parentId }),
  likeComment: (commentId: number) => req<{ liked: boolean; count: number }>(`/comments/${commentId}/like`, 'POST'),
  repost: (postId: number) => req<{ reposted: boolean; count: number }>(`/posts/${postId}/repost`, 'POST'),
}
