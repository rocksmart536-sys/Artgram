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
import Translatable from '../components/Translatable'
import { useT } from '../i18n'

/** Un poème ou un texte : lecture, likes, favoris, commentaires. */
export default function OneShot() {
  const { id } = useParams()
  const { t, tn } = useT()
  const nav = useNavigate()
  const { me } = useMe()
  const { data: w, setData, error, loading } = useLoad(() => api.work(id!), [id])
  const [following, setFollowing] = useState<boolean | null>(null)
  const [err, setErr] = useState('')
  const authorId = w && !w.is_mine ? w.user_id : null
  useEffect(() => { if (authorId) api.artist(authorId).then(a => setFollowing(a.is_following)).catch(() => {}) }, [authorId])
  if (loading && !w) return <><PageHead title={t('os.title')} back /><p className="empty">{t('common.loading')}</p></>
  if (error || !w) return <><PageHead title={t('os.title')} back /><div className="empty big"><h2>{t('common.notFound')}</h2><p>{error}</p></div></>
  const patch = (p: Partial<typeof w>) => setData({ ...w, ...p })
  const like = () => api.likeWork(w.id).then(r => patch({ liked: r.liked, likes: r.count })).catch(e => setErr(e.message))
  const save = () => api.saveWork(w.id).then(r => patch({ saved: r.saved })).catch(e => setErr(e.message))
  const follow = () => api.follow(w.user_id).then(r => setFollowing(r.following)).catch(e => setErr(e.message))
  const remove = async () => {
    if (!confirm(t('os.confirmDelete'))) return
    try { await api.deleteWork(w.id); nav('/hub', { replace: true }) } catch (e) { setErr((e as Error).message) }
  }
  return (
    <>
      <PageHead title={kindLabel[w.kind]} back />
      <article className="reader-card" style={themeStyle(w.theme)}>
        {w.cover_url && <img className="poem-cover" src={w.cover_url} alt="" />}
        <h2 style={{ color: w.theme.accent }}>{w.title}</h2>
        {w.genre && <small className="genre-tag" style={{ borderColor: w.theme.accent }}>{w.genre}</small>}
        <Translatable id={`work-${w.id}`} text={w.content}>{shown => <div className="body-text">{shown}</div>}</Translatable>
      </article>
      <div className="row between pad">
        <Link to={`/artiste/${w.user_id}`} className="row"><Avatar src={w.author_avatar} name={w.author_name} /><div><b>{w.author_name}</b><small className="muted block">{timeAgo(w.created_at)}</small></div></Link>
        {!w.is_mine && me && <button className={'btn' + (following ? ' ghost' : '')} onClick={follow}>{following ? t('common.following') : t('common.follow')}</button>}
      </div>
      <div className="row actions pad">
        <button className={'icon' + (w.liked ? ' liked' : '')} onClick={like} aria-label={t('common.like')}>♥</button><small>{num(w.likes)}</small>
        <div className="grow" /><span className="icon">💬</span><small>{w.comments}</small>
        <div className="grow" /><small className="muted">{tn('soc.reads', w.views)}</small>
        <button className={'icon' + (w.saved ? ' saved' : '')} onClick={save} aria-label={t('common.favorite')}>★</button>
      </div>
      {w.is_mine && (
        <div className="row pad wrap">
          <Link to={`/studio/ecrit/${w.id}`} className="btn dark">{t('common.edit')}</Link>
          <button className="btn ghost" onClick={remove}>{t('common.delete')}</button>
          {!w.is_published && <span className="chip">{t('common.draft')}</span>}
        </div>
      )}
      {err && <p className="err">{err}</p>}
      <Comments workId={w.id} ownerId={w.user_id} meId={me?.id ?? null} onCount={n => patch({ comments: n })} />
    </>
  )
}
