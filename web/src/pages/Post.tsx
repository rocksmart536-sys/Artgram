import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { api } from '../api'
import Art, { Avatar } from '../components/Art'
import Comments from '../components/Comments'
import PageHead from '../components/PageHead'
import { useT } from '../i18n'
import { downloadOriginal } from '../lib/download'
import { num, timeAgo } from '../lib/format'
import { socialApi, useSocialCaps } from '../lib/social'
import { haptic, notifyHaptic } from '../lib/telegram'
import { useLoad } from '../lib/useLoad'

export default function Post() {
  const { id } = useParams()
  const { t, tn } = useT()
  const nav = useNavigate()
  const caps = useSocialCaps()
  const { data: post, setData, error, loading } = useLoad(() => api.post(id!), [id])
  const me = useLoad(() => api.me().catch(() => null), [])
  const [following, setFollowing] = useState(false)
  const [err, setErr] = useState('')
  const [toast, setToast] = useState('')
  const [dl, setDl] = useState(false)
  const timer = useRef<number>()
  const authorId = post?.user_id
  useEffect(() => { if (authorId) api.artist(authorId).then(a => setFollowing(a.is_following)).catch(() => {}) }, [authorId])
  useEffect(() => () => window.clearTimeout(timer.current), [])
  const say = (m: string) => { setToast(m); window.clearTimeout(timer.current); timer.current = window.setTimeout(() => setToast(''), 3500) }

  if (loading && !post) return <><PageHead title={t('post.title')} back /><p className="empty">{t('common.loading')}</p></>
  if (error || !post) return <><PageHead title={t('post.title')} back /><div className="empty big"><h2>{t('common.notFound')}</h2><p>{error}</p></div></>
  const mine = me.data?.id === post.user_id
  const like = () => api.likePost(post.id).then(r => setData({ ...post, liked: r.liked, likes: r.count })).catch(e => setErr(e.message))
  const save = () => api.savePost(post.id).then(r => setData({ ...post, saved: r.saved })).catch(e => setErr(e.message))
  const follow = () => api.follow(post.user_id).then(r => setFollowing(r.following)).catch(e => setErr(e.message))
  const remove = async () => {
    if (!confirm(t('post.confirmDelete'))) return
    try { await api.deletePost(post.id); nav('/hub', { replace: true }) } catch (e) { setErr((e as Error).message) }
  }
  // Republier : seulement quand le serveur le gère ; le compteur affiché est celui du serveur
  const repost = async () => {
    if (!caps.reposts) return say(t('soc.soon'))
    haptic()
    try {
      const r = await socialApi.repost(post.id)
      setData({ ...post, reposted: r.reposted, reposts: r.count }); notifyHaptic('success'); say(r.reposted ? t('soc.repostDone') : t('soc.repostUndone'))
    } catch (e) { notifyHaptic('error'); setErr((e as Error).message) }
  }
  const download = async () => {
    if (dl) return
    haptic(); setDl(true); setErr('')
    try { if ((await downloadOriginal(post.image_url, post.title || post.artist_name)) === 'opened') say(t('dl.opened')) }
    catch (e) { notifyHaptic('error'); setErr(t('dl.fail', { msg: (e as Error).message })) } finally { setDl(false) }
  }
  const counts = [
    typeof post.views === 'number' ? tn('soc.views', post.views) : null,
    typeof post.reposts === 'number' && post.reposts > 0 ? tn('soc.repostCount', post.reposts) : null,
  ].filter(Boolean)

  return (
    <>
      <PageHead title={t('post.title')} back />
      <Art hue={285} src={post.image_url} ratio={post.ratio} />
      <div className="row between pad">
        <Link to={`/artiste/${post.user_id}`} className="row"><Avatar src={post.avatar_url} name={post.artist_name} /><div><b>{post.artist_name}</b><small className="muted block">{post.handle ? post.handle + ' · ' : ''}{timeAgo(post.created_at)}</small></div></Link>
        {mine ? <button className="btn ghost" onClick={remove}>{t('common.delete')}</button> : <button className={'btn' + (following ? ' ghost' : '')} onClick={follow}>{following ? t('common.following') : t('common.follow')}</button>}
      </div>
      <p className="pad"><b>{post.title}</b>{post.caption && <><br />{post.caption}</>}</p>
      <div className="row actions pad">
        <button className={'icon' + (post.liked ? ' liked' : '')} onClick={like} aria-label={t('common.like')} aria-pressed={post.liked}>♥</button><small>{num(post.likes)}</small>
        <span className="icon" aria-hidden="true">💬</span><small>{post.comments}</small>
        <button className={'icon pa-repost' + (post.reposted ? ' on' : '') + (caps.reposts ? '' : ' off')} onClick={() => void repost()} aria-pressed={!!post.reposted} aria-disabled={!caps.reposts} aria-label={post.reposted ? t('soc.reposted') : t('soc.repost')}>🔁</button>
        {typeof post.reposts === 'number' && <small>{num(post.reposts)}</small>}
        <div className="grow" />
        <button className="icon" onClick={() => void download()} disabled={dl} aria-label={t('dl.hint')} title={t('dl.hint')}>{dl ? '…' : '⬇'}</button>
        <button className={'icon' + (post.saved ? ' saved' : '')} onClick={save} aria-label={t('common.favorite')}>★</button>
      </div>
      {counts.length > 0 && <p className="pa-meta muted">{counts.join(' · ')}</p>}
      {toast && <p className="pa-toast" role="status">{toast}</p>}
      {err && <p className="err">{err}</p>}
      <Comments target="post" workId={post.id} ownerId={post.user_id} meId={me.data?.id ?? null} onCount={n => setData({ ...post, comments: n })} />
    </>
  )
}
