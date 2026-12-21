import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { api, type Comment } from '../api'
import { Avatar } from './Art'
import { useT } from '../i18n'
import { timeAgo } from '../lib/format'
import { haptic } from '../lib/telegram'
import { socialApi, useSocialCaps } from '../lib/social'
import { useLoad } from '../lib/useLoad'

/** Commentaires d'une œuvre ou d'un dessin, avec réponses (un niveau) et likes de commentaires quand le serveur les gère. */
export default function Comments({ workId, ownerId, meId, onCount, target = 'work' }: { workId: number; ownerId: number; meId: number | null; onCount: (n: number) => void; target?: 'work' | 'post' }) {
  const { t, tn } = useT()
  const caps = useSocialCaps()
  const isPost = target === 'post'
  const { data, setData, error } = useLoad(() => (isPost ? api.postComments(workId) : api.comments(workId)), [workId, isPost])
  const [text, setText] = useState('')
  const [replyTo, setReplyTo] = useState<Comment | null>(null)
  const [open, setOpen] = useState<Set<number>>(new Set())
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const [soon, setSoon] = useState(false)

  // Fils : commentaires principaux + leurs réponses, dans l'ordre d'envoi
  const { roots, repliesOf } = useMemo(() => {
    const all = data ?? []
    const ids = new Set(all.map(c => c.id))
    const map = new Map<number, Comment[]>()
    const top: Comment[] = []
    for (const c of all) {
      if (c.parent_id && ids.has(c.parent_id)) map.set(c.parent_id, [...(map.get(c.parent_id) ?? []), c])
      else top.push(c)
    }
    return { roots: top, repliesOf: map }
  }, [data])

  const notSupported = () => { setSoon(true); setTimeout(() => setSoon(false), 3500) }
  const send = async () => {
    if (!text.trim() || busy) return
    setBusy(true); setErr('')
    try {
      // Une réponse à une réponse s'attache au commentaire principal (un seul niveau d'imbrication)
      const rootId = replyTo ? (replyTo.parent_id ?? replyTo.id) : null
      const body = replyTo && replyTo.parent_id ? `@${replyTo.author_name} ${text.trim()}` : text.trim()
      const c = rootId ? await socialApi.reply(target, workId, body, rootId) : await (isPost ? api.addPostComment : api.addComment)(workId, body)
      const next = [...(data ?? []), c]; setData(next); onCount(next.length); setText('')
      if (rootId) setOpen(o => new Set(o).add(rootId))
      setReplyTo(null)
    } catch (e) { setErr((e as Error).message) } finally { setBusy(false) }
  }
  const del = async (id: number) => {
    try {
      await (isPost ? api.deletePostComment : api.deleteComment)(workId, id)
      const gone = new Set([id, ...(repliesOf.get(id)?.map(r => r.id) ?? [])])
      const next = (data ?? []).filter(c => !gone.has(c.id)); setData(next); onCount(next.length)
    } catch (e) { setErr((e as Error).message) }
  }
  const like = async (c: Comment) => {
    if (!caps.commentLikes) return notSupported()
    haptic()
    try { const r = await socialApi.likeComment(c.id); setData((data ?? []).map(x => (x.id === c.id ? { ...x, liked: r.liked, likes: r.count } : x))) } catch (e) { setErr((e as Error).message) }
  }
  const startReply = (c: Comment) => { if (!caps.replies) return notSupported(); haptic(); setReplyTo(c); document.getElementById('cm-input')?.focus() }

  const item = (c: Comment, reply = false) => {
    const canDelete = c.user_id === meId || ownerId === meId
    const n = c.likes ?? 0
    return (
      <div key={c.id} className={'comment cm' + (reply ? ' cm-reply' : '')}>
        <Link to={`/artiste/${c.user_id}`}><Avatar src={c.author_avatar} name={c.author_name} className={reply ? 'mini' : ''} /></Link>
        <div className="grow cm-main">
          <div className="cm-head"><b>{c.author_name}</b> <small className="muted">{timeAgo(c.created_at)}</small></div>
          <p className="ctext">{c.body}</p>
          <div className="cm-acts">
            <button type="button" className={'cm-act' + (c.liked ? ' on' : '') + (caps.commentLikes ? '' : ' off')} aria-pressed={!!c.liked} aria-disabled={!caps.commentLikes}
              aria-label={c.liked ? t('soc.unlikeComment') : t('soc.likeComment')} onClick={() => void like(c)}>
              <span aria-hidden="true">{c.liked ? '♥' : '♡'}</span>{caps.commentLikes && <span className="cm-n">{n}</span>}
            </button>
            {!reply || caps.replies ? <button type="button" className={'cm-act' + (caps.replies ? '' : ' off')} aria-disabled={!caps.replies} onClick={() => startReply(c)}>{t('soc.reply')}</button> : null}
            {canDelete && <button type="button" className="cm-act cm-del" aria-label={t('soc.deleteAria')} onClick={() => void del(c.id)}>✕</button>}
          </div>
          {!reply && (repliesOf.get(c.id)?.length ?? 0) > 0 && (() => {
            const list = repliesOf.get(c.id)!
            const shown = open.has(c.id)
            return (
              <>
                <button type="button" className="cm-toggle" aria-expanded={shown} onClick={() => setOpen(o => { const x = new Set(o); if (shown) x.delete(c.id); else x.add(c.id); return x })}>
                  {shown ? t('soc.hideReplies') : tn('soc.showReplies', list.length)}
                </button>
                {shown && <div className="cm-thread">{list.map(r => item(r, true))}</div>}
              </>
            )
          })()}
        </div>
      </div>
    )
  }

  return (
    <section className="comments">
      <p className="pad"><b>{t('soc.comments')}</b></p>
      {error && <p className="empty">{error}</p>}
      {roots.map(c => item(c))}
      {data && !data.length && <p className="muted pad">{t('soc.none')}</p>}
      {replyTo && (
        <div className="cm-replying"><span>{t('soc.replyingTo', { name: replyTo.author_name })}</span><button type="button" className="link" onClick={() => setReplyTo(null)}>{t('common.cancel')}</button></div>
      )}
      <div className="composer">
        <input id="cm-input" value={text} maxLength={1000} placeholder={replyTo ? t('soc.addReply') : t('soc.add')} onChange={e => setText(e.target.value)} onKeyDown={e => e.key === 'Enter' && send()} />
        <button className="btn" disabled={busy || !text.trim()} onClick={send}>{t('common.send')}</button>
      </div>
      {soon && <p className="cm-soon" role="status">{t('soc.soon')}</p>}
      {err && <p className="err">{err}</p>}
    </section>
  )
}
