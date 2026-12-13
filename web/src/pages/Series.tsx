import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { api } from '../api'
import { Avatar } from '../components/Art'
import Comments from '../components/Comments'
import PageHead from '../components/PageHead'
import { Cover } from '../components/WorkCard'
import { kindLabel, mb, num, releaseLabel, timeAgo } from '../lib/format'
import { getProgress } from '../lib/progress'
import { openFile } from '../lib/telegram'
import { themeStyle } from '../lib/theme'
import { useLoad } from '../lib/useLoad'
import { useMe } from '../lib/me'

/** Page d'une série (manga ou livre) : couverture, chapitres, bibliothèque, commentaires. */
export default function Series() {
  const { id } = useParams()
  const nav = useNavigate()
  const { me } = useMe()
  const { data: w, setData, error, loading } = useLoad(() => api.work(id!), [id])
  const [following, setFollowing] = useState<boolean | null>(null)
  const [newest, setNewest] = useState(false)
  const [err, setErr] = useState('')
  const authorId = w && !w.is_mine ? w.user_id : null
  useEffect(() => { if (authorId) api.artist(authorId).then(a => setFollowing(a.is_following)).catch(() => {}) }, [authorId])

  if (loading && !w) return <><PageHead title="Série" back /><p className="empty">Chargement…</p></>
  if (error || !w) return <><PageHead title="Série" back /><div className="empty big"><h2>Introuvable</h2><p>{error}</p></div></>

  const patch = (p: Partial<typeof w>) => setData({ ...w, ...p })
  const like = () => api.likeWork(w.id).then(r => patch({ liked: r.liked, likes: r.count })).catch(e => setErr(e.message))
  const save = () => api.saveWork(w.id).then(r => patch({ saved: r.saved })).catch(e => setErr(e.message))
  const follow = () => api.follow(w.user_id).then(r => setFollowing(r.following)).catch(e => setErr(e.message))
  const remove = async () => {
    if (!confirm('Supprimer définitivement cette série et tous ses chapitres ?')) return
    try { await api.deleteWork(w.id); nav('/studio', { replace: true }) } catch (e) { setErr((e as Error).message) }
  }

  const published = w.chapters.filter(c => c.is_published)
  const progress = getProgress(w.id)
  const resume = progress && published.some(c => c.id === progress.chapterId) ? progress : null
  const start = resume ? resume.chapterId : published[0]?.id
  const ordered = newest ? [...w.chapters].reverse() : w.chapters

  return (
    <>
      <PageHead title={kindLabel[w.kind]} back />
      <div className="book-head" style={themeStyle(w.theme)}>
        <Cover work={w} className="big" />
        <h2 style={{ color: w.theme.accent }}>{w.title}</h2>
        <div className="row wchips" style={{ justifyContent: 'center' }}>
          {w.genre && <span className="chip chip-t">{w.genre}</span>}
          <span className={'chip' + (w.is_completed ? ' ok' : '')}>{w.is_completed ? 'Terminé' : 'En cours'}</span>
          {w.mature && <span className="chip warn">18+</span>}
          {!w.is_published && <span className="chip">Brouillon</span>}
        </div>
        {w.tags.length > 0 && <div className="row wrap" style={{ justifyContent: 'center', gap: 6, marginTop: 8 }}>{w.tags.map(t => <Link key={t} to={`/lire?tag=${t}`} className="tag">#{t}</Link>)}</div>}
        <div className="stats stats-in">
          <div><b>{published.length}</b><small>Chapitres</small></div>
          <div><b>{num(w.reads)}</b><small>Lectures</small></div>
          <div><b>{num(w.likes)}</b><small>Likes</small></div>
        </div>
      </div>

      <div className="row pad wrap">
        {start && <Link to={`/serie/${w.id}/lire/${start}`} className="btn">{resume ? `Continuer · ch. ${resume.position}` : 'Commencer à lire'}</Link>}
        <button className={'btn' + (w.saved ? ' ghost' : ' dark')} onClick={save}>{w.saved ? '★ Dans ma bibliothèque' : '☆ Bibliothèque'}</button>
        <button className={'icon' + (w.liked ? ' liked' : '')} onClick={like} aria-label="J’aime">♥</button><small>{num(w.likes)}</small>
      </div>
      {!w.saved && !w.is_mine && published.length > 0 && <small className="muted pad block">Ajoute la série à ta bibliothèque pour être prévenu de chaque nouveau chapitre.</small>}

      {w.synopsis && <p className="pad synopsis">{w.synopsis}</p>}
      {w.files.length > 0 && (
        <div className="row pad wrap">
          {w.files.map(f => <button key={f.id} className="btn dark" onClick={() => openFile(f.url, f.format !== 'pdf')}>{f.format === 'pdf' ? 'Lire le PDF' : `Télécharger ${f.format.toUpperCase()}`} <small>({mb(f.size)})</small></button>)}
        </div>
      )}

      <section>
        <div className="row between pad">
          <b>{w.chapters.length} chapitre{w.chapters.length > 1 ? 's' : ''}</b>
          {w.chapters.length > 1 && <button className="link" onClick={() => setNewest(!newest)}>{newest ? 'Du premier au dernier' : 'Du dernier au premier'}</button>}
        </div>
        {ordered.map(c => (
          <div key={c.id} className="card chap">
            {w.kind === 'manga' ? (c.thumb_url ? <img className="chap-thumb" src={c.thumb_url} alt="" loading="lazy" /> : <div className="chap-thumb" />) : <span className="chap-n">{c.position}</span>}
            <Link to={c.is_published || w.is_mine ? `/serie/${w.id}/lire/${c.id}` : '#'} className="grow">
              <small className="muted">Chapitre {c.position}</small><b className="block">{c.title}</b>
              <small className="muted">
                {c.is_published ? `${c.published_at ? timeAgo(c.published_at) : ''} · 👁 ${num(c.views)} · ♥ ${num(c.likes)}${w.kind === 'book' && c.word_count ? ` · ${num(c.word_count)} mots` : ''}` : c.publish_at ? `Programmé ${releaseLabel(c.publish_at)}` : 'Brouillon'}
              </small>
            </Link>
            {!c.is_published && <span className={'chip' + (c.publish_at ? ' soon' : '')}>{c.publish_at ? 'Programmé' : 'Brouillon'}</span>}
          </div>
        ))}
        {!w.chapters.length && <p className="muted pad">{w.is_mine ? 'Ajoute ton premier chapitre : les lecteurs seront prévenus à sa sortie.' : 'Aucun chapitre pour l’instant.'}</p>}
      </section>

      {w.is_mine && (
        <div className="row pad wrap">
          <Link to={`/studio/serie/${w.id}`} className="btn">Gérer la série</Link>
          <Link to={`/studio/serie/${w.id}/chapitre/nouveau`} className="btn dark">+ Chapitre</Link>
          <button className="btn danger" onClick={remove}>Supprimer</button>
        </div>
      )}

      <div className="row between pad">
        <Link to={`/artiste/${w.user_id}`} className="row"><Avatar src={w.author_avatar} name={w.author_name} /><div><b>{w.author_name}</b><small className="muted block">{timeAgo(w.created_at)}</small></div></Link>
        {!w.is_mine && me && <button className={'btn' + (following ? ' ghost' : '')} onClick={follow}>{following ? 'Abonné' : 'Suivre'}</button>}
      </div>
      {err && <p className="err">{err}</p>}
      <Comments workId={w.id} ownerId={w.user_id} meId={me?.id ?? null} onCount={n => patch({ comments: n })} />
    </>
  )
}
