import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { api, openFile } from '../api'
import { Avatar } from '../components/Art'
import Comments from '../components/Comments'
import TopBar from '../components/TopBar'
import { Cover } from '../components/WorkCard'
import { kindLabel, mb, themeStyle, timeAgo, useLoad } from '../writing'

export default function WorkPage() {
  const { id } = useParams()
  const nav = useNavigate()
  const { data: w, setData, error, loading } = useLoad(() => api.work(id!), [id])
  const me = useLoad(() => api.me(), [])
  const [following, setFollowing] = useState<boolean | null>(null)
  const [err, setErr] = useState('')
  const authorId = w && !w.is_mine ? w.user_id : null
  useEffect(() => { if (authorId) api.artist(authorId).then(a => setFollowing(a.is_following)).catch(() => {}) }, [authorId])
  if (loading && !w) return <><TopBar title="Écrit" back /><p className="empty">Chargement…</p></>
  if (error || !w) return <><TopBar title="Écrit" back /><div className="empty big"><h2>Introuvable</h2><p>{error}</p></div></>

  const patch = (p: Partial<typeof w>) => setData({ ...w, ...p })
  const like = () => api.likeWork(w.id).then(r => patch({ liked: r.liked, likes: r.count })).catch(e => setErr(e.message))
  const save = () => api.saveWork(w.id).then(r => patch({ saved: r.saved })).catch(e => setErr(e.message))
  const follow = () => api.follow(w.user_id).then(r => setFollowing(r.following)).catch(e => setErr(e.message))
  const remove = async () => {
    if (!confirm('Supprimer définitivement cet écrit ?')) return
    try { await api.deleteWork(w.id); nav('/ecrits', { replace: true }) } catch (e) { setErr((e as Error).message) }
  }
  const firstChapter = w.chapters[0]

  const author = (
    <div className="row between pad">
      <Link to={`/artiste/${w.user_id}`} className="row"><Avatar hue={285} src={w.author_avatar ?? undefined} /><div><b>{w.author_name}</b><small className="muted block">{timeAgo(w.created_at)}</small></div></Link>
      {!w.is_mine && <button className={'btn' + (following ? ' ghost' : '')} onClick={follow}>{following ? 'Abonné' : 'Suivre'}</button>}
    </div>
  )
  const actions = (
    <div className="row actions pad">
      <button className={'icon' + (w.liked ? ' liked' : '')} onClick={like} aria-label="J’aime">♥</button><small>{w.likes}</small>
      <div className="grow" /><span className="icon">💬</span><small>{w.comments}</small>
      <div className="grow" /><small className="muted">{w.views} lecture{w.views > 1 ? 's' : ''}</small>
      <button className={'icon' + (w.saved ? ' saved' : '')} onClick={save} aria-label="Favori">★</button>
    </div>
  )
  const owner = w.is_mine && (
    <div className="row pad wrap">
      <Link to={`/ecrits/${w.id}/modifier`} className="btn dark">Modifier</Link>
      {w.kind === 'book' && <Link to={`/ecrits/${w.id}/chapitre/nouveau`} className="btn">+ Chapitre</Link>}
      <button className="btn ghost" onClick={remove}>Supprimer</button>
      {!w.is_published && <span className="chip">Brouillon</span>}
    </div>
  )

  return (
    <>
      <TopBar title={kindLabel[w.kind]} back />
      {w.kind !== 'book' ? (
        <article className="reader-card" style={themeStyle(w.theme)}>
          {w.cover_url && <img className="poem-cover" src={w.cover_url} alt="" />}
          <h2 style={{ color: w.theme.accent }}>{w.title}</h2>
          {w.genre && <small className="genre-tag" style={{ borderColor: w.theme.accent }}>{w.genre}</small>}
          <div className="body-text">{w.content}</div>
        </article>
      ) : (
        <>
          <div className="book-head" style={themeStyle(w.theme)}>
            <Cover work={w} className="big" />
            <h2 style={{ color: w.theme.accent }}>{w.title}</h2>
            <div className="row wchips" style={{ justifyContent: 'center' }}>
              {w.genre && <span className="chip chip-t">{w.genre}</span>}
              <span className={'chip' + (w.is_completed ? ' ok' : '')}>{w.is_completed ? 'Terminé' : 'En cours'}</span>
            </div>
          </div>
          {w.synopsis && <p className="pad synopsis">{w.synopsis}</p>}
          <div className="row pad wrap">
            {firstChapter && <Link to={`/ecrits/${w.id}/lire/${firstChapter.id}`} className="btn">Lire</Link>}
            {w.files.map(f => (
              <button key={f.id} className="btn dark" onClick={() => openFile(f.url, f.format !== 'pdf')}>
                {f.format === 'pdf' ? 'Lire le PDF' : `Télécharger ${f.format.toUpperCase()}`} <small>({mb(f.size)})</small>
              </button>
            ))}
          </div>
          {!firstChapter && !w.files.length && <p className="muted pad">Ce livre n’a pas encore de contenu.</p>}
          {w.chapters.length > 0 && (
            <section>
              <p className="pad"><b>{w.chapters.length} chapitre{w.chapters.length > 1 ? 's' : ''}</b></p>
              {w.chapters.map(c => (
                <div key={c.id} className="card row chap">
                  <Link to={`/ecrits/${w.id}/lire/${c.id}`} className="grow"><small className="muted">Chapitre {c.position}</small><b className="block">{c.title}</b></Link>
                  {w.is_mine && <Link to={`/ecrits/chapitre/${c.id}/modifier`} className="icon" aria-label="Modifier le chapitre">✎</Link>}
                </div>
              ))}
            </section>
          )}
        </>
      )}
      {author}
      {actions}
      {owner}
      {err && <p className="err">{err}</p>}
      <Comments workId={w.id} ownerId={w.user_id} meId={me.data?.id ?? null} onCount={n => patch({ comments: n })} />
    </>
  )
}
