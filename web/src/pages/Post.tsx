import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { api } from '../api'
import Art, { Avatar } from '../components/Art'
import Comments from '../components/Comments'
import PageHead from '../components/PageHead'
import { timeAgo } from '../lib/format'
import { useLoad } from '../lib/useLoad'
export default function Post() {
  const { id } = useParams()
  const nav = useNavigate()
  const { data: post, setData, error, loading } = useLoad(() => api.post(id!), [id])
  const me = useLoad(() => api.me().catch(() => null), [])
  const [following, setFollowing] = useState(false)
  const [err, setErr] = useState('')
  const authorId = post?.user_id
  useEffect(() => { if (authorId) api.artist(authorId).then(a => setFollowing(a.is_following)).catch(() => {}) }, [authorId])
  if (loading && !post) return <><PageHead title="Publication" back /><p className="empty">Chargement…</p></>
  if (error || !post) return <><PageHead title="Publication" back /><div className="empty big"><h2>Introuvable</h2><p>{error}</p></div></>
  const mine = me.data?.id === post.user_id
  const like = () => api.likePost(post.id).then(r => setData({ ...post, liked: r.liked, likes: r.count })).catch(e => setErr(e.message))
  const save = () => api.savePost(post.id).then(r => setData({ ...post, saved: r.saved })).catch(e => setErr(e.message))
  const follow = () => api.follow(post.user_id).then(r => setFollowing(r.following)).catch(e => setErr(e.message))
  const remove = async () => {
    if (!confirm('Supprimer cette publication ?')) return
    try { await api.deletePost(post.id); nav('/hub', { replace: true }) } catch (e) { setErr((e as Error).message) }
  }
  return (
    <>
      <PageHead title="Publication" back />
      <Art hue={285} src={post.image_url} ratio={post.ratio} />
      <div className="row between pad">
        <Link to={`/artiste/${post.user_id}`} className="row"><Avatar src={post.avatar_url} name={post.artist_name} /><div><b>{post.artist_name}</b><small className="muted block">{post.handle ? post.handle + ' · ' : ''}{timeAgo(post.created_at)}</small></div></Link>
        {mine ? <button className="btn ghost" onClick={remove}>Supprimer</button> : <button className={'btn' + (following ? ' ghost' : '')} onClick={follow}>{following ? 'Abonné' : 'Suivre'}</button>}
      </div>
      <p className="pad"><b>{post.title}</b>{post.caption && <><br />{post.caption}</>}</p>
      <div className="row actions pad">
        <button className={'icon' + (post.liked ? ' liked' : '')} onClick={like} aria-label="J’aime">♥</button><small>{post.likes}</small>
        <div className="grow" /><span className="icon">💬</span><small>{post.comments}</small><div className="grow" />
        <button className={'icon' + (post.saved ? ' saved' : '')} onClick={save} aria-label="Favori">★</button>
      </div>
      {err && <p className="err">{err}</p>}
      <Comments target="post" workId={post.id} ownerId={post.user_id} meId={me.data?.id ?? null} onCount={n => setData({ ...post, comments: n })} />
    </>
  )
}
