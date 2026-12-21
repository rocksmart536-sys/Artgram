import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { api } from '../api'
import { Avatar } from '../components/Art'
import PageHead from '../components/PageHead'
import { num, timeAgo } from '../lib/format'
import { useLoad } from '../lib/useLoad'
import { useT } from '../i18n'

/** Lecteur de tuto : fichier vidéo (lecture progressive) ou YouTube. */
export default function Tutorial() {
  const { t: tr } = useT()
  const { id } = useParams()
  const nav = useNavigate()
  const { data: t, setData, error, loading } = useLoad(() => api.tutorial(id!), [id])
  const [err, setErr] = useState('')
  if (loading && !t) return <><PageHead title={tr('tutos.one')} back /><p className="empty">{tr('common.loading')}</p></>
  if (error || !t) return <><PageHead title={tr('tutos.one')} back /><div className="empty big"><h2>{tr('common.notFound')}</h2><p>{error}</p></div></>
  const like = () => api.likeTutorial(t.id).then(r => setData({ ...t, liked: r.liked, likes: r.count })).catch(e => setErr(e.message))
  const remove = async () => {
    if (!confirm(tr('tutos.confirmDelete'))) return
    try { await api.deleteTutorial(t.id); nav('/tutos', { replace: true }) } catch (e) { setErr((e as Error).message) }
  }
  return (
    <>
      <PageHead title={tr('tutos.one')} back />
      <div className="player">
        {t.video.type === 'file'
          ? <video src={t.video.url} controls playsInline preload="metadata" poster={t.thumb_url ?? undefined} />
          : t.video.id ? <iframe src={`https://www.youtube-nocookie.com/embed/${t.video.id}`} title={t.title} allow="encrypted-media; picture-in-picture; fullscreen" allowFullScreen referrerPolicy="strict-origin-when-cross-origin" /> : <p className="empty">{tr('tutos.unavailable')}</p>}
      </div>
      <h2 className="pad tuto-title">{t.title}</h2>
      <p className="pad muted">{t.category ?? tr('tutos.one')} · 👁 {num(t.views)} · {timeAgo(t.created_at)}</p>
      <div className="row between pad">
        <Link to={`/artiste/${t.user_id}`} className="row"><Avatar src={t.author_avatar} name={t.author_name} /><div><b>{t.author_name}</b><small className="muted block">{t.author_handle ?? ''}</small></div></Link>
        <div className="row"><button className={'icon' + (t.liked ? ' liked' : '')} onClick={like} aria-label={tr('common.like')}>♥</button><small>{t.likes}</small></div>
      </div>
      {t.description && <p className="pad synopsis">{t.description}</p>}
      {t.is_mine && <div className="row pad"><button className="btn ghost" onClick={remove}>{tr('common.delete')}</button></div>}
      {err && <p className="err">{err}</p>}
    </>
  )
}
