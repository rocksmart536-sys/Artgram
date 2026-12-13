import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { api } from '../api'
import { Avatar } from '../components/Art'
import Comments from '../components/Comments'
import PageHead from '../components/PageHead'
import { kindLabel, num, timeAgo } from '../lib/format'
import { themeStyle } from '../lib/theme'
import { useLoad } from '../lib/useLoad'
import { useMe } from '../lib/me'

/** Un poème ou un texte : lecture, likes, favoris, commentaires. */
export default function OneShot() {
  const { id } = useParams()
  const nav = useNavigate()
  const { me } = useMe()
  const { data: w, setData, error, loading } = useLoad(() => api.work(id!), [id])
  const [following, setFollowing] = useState<boolean | null>(null)
  const [err, setErr] = useState('')
  const authorId = w && !w.is_mine ? w.user_id : null
  useEffect(() => { if (authorId) api.artist(authorId).then(a => setFollowing(a.is_following)).catch(() => {}) }, [authorId])
  if (loading && !w) return <><PageHead title="Écrit" back /><p className="empty">Chargement…</p></>
  if (error || !w) return <><PageHead title="Écrit" back /><div className="empty big"><h2>Introuvable</h2><p>{error}</p></div></>
  const patch = (p: Partial<typeof w>) => setData({ ...w, ...p })
  const like = () => api.likeWork(w.id).then(r => patch({ liked: r.liked, likes: r.count })).catch(e => setErr(e.message))
  const save = () => api.saveWork(w.id).then(r => patch({ saved: r.saved })).catch(e => setErr(e.message))
  const follow = () => api.follow(w.user_id).then(r => setFollowing(r.following)).catch(e => setErr(e.message))
  const remove = async () => {
    if (!confirm('Supprimer définitivement cet écrit ?')) return
    try { await api.deleteWork(w.id); nav('/hub', { replace: true }) } catch (e) { setErr((e as Error).message) }
  }
  return (
    <>
      <PageHead title={kindLabel[w.kind]} back />
      <article className="reader-card" style={themeStyle(w.theme)}>
        {w.cover_url && <img className="poem-cover" src={w.cover_url} alt="" />}
        <h2 style={{ color: w.theme.accent }}>{w.title}</h2>
        {w.genre && <small className="genre-tag" style={{ borderColor: w.theme.accent }}>{w.genre}</small>}
        <div className="body-text">{w.content}</div>
      </article>
      <div className="row between pad">
        <Link to={`/artiste/${w.user_id}`} className="row"><Avatar src={w.author_avatar} name={w.author_name} /><div><b>{w.author_name}</b><small className="muted block">{timeAgo(w.created_at)}</small></div></Link>
        {!w.is_mine && me && <button className={'btn' + (following ? ' ghost' : '')} onClick={follow}>{following ? 'Abonné' : 'Suivre'}</button>}
      </div>
      <div className="row actions pad">
        <button className={'icon' + (w.liked ? ' liked' : '')} onClick={like} aria-label="J’aime">♥</button><small>{num(w.likes)}</small>
        <div className="grow" /><span className="icon">💬</span><small>{w.comments}</small>
        <div className="grow" /><small className="muted">{w.views} lecture{w.views > 1 ? 's' : ''}</small>
        <button className={'icon' + (w.saved ? ' saved' : '')} onClick={save} aria-label="Favori">★</button>
      </div>
      {w.is_mine && (
        <div className="row pad wrap">
          <Link to={`/studio/ecrit/${w.id}`} className="btn dark">Modifier</Link>
          <button className="btn ghost" onClick={remove}>Supprimer</button>
          {!w.is_published && <span className="chip">Brouillon</span>}
        </div>
      )}
      {err && <p className="err">{err}</p>}
      <Comments workId={w.id} ownerId={w.user_id} meId={me?.id ?? null} onCount={n => patch({ comments: n })} />
    </>
  )
}
