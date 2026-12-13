import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { api } from '../api'
import { saveProgress } from '../lib/progress'
import { useSettings } from '../lib/settings'
import { themeStyle } from '../lib/theme'
import { useLoad } from '../lib/useLoad'
import { num } from '../lib/format'

/** Lecteur de chapitre : pages de manga en défilement vertical, ou texte d'un livre avec le thème de l'auteur. */
export default function Reader() {
  const { id, cid } = useParams()
  const nav = useNavigate()
  const [s, set] = useSettings()
  const { data: ch, setData, error, loading } = useLoad(() => api.chapter(cid!), [cid])
  const [work, setWork] = useState<{ cover: string | null } | null>(null)
  const top = useRef<HTMLDivElement>(null)
  useEffect(() => { window.scrollTo(0, 0) }, [cid])
  useEffect(() => {
    if (!ch) return
    saveProgress({ workId: ch.work.id, chapterId: ch.id, position: ch.position, title: ch.work.title, kind: ch.work.kind, cover: work?.cover ?? null })
  }, [ch, work])
  useEffect(() => { if (ch && !work) api.work(ch.work.id).then(w => setWork({ cover: w.cover_url })).catch(() => setWork({ cover: null })) }, [ch, work])

  if (loading && !ch) return <p className="empty">Chargement…</p>
  if (error || !ch) return <div className="empty big"><h2>Chapitre introuvable</h2><p>{error}</p><Link className="btn" to={`/serie/${id}`}>Retour à la série</Link></div>

  const manga = ch.work.kind === 'manga'
  const like = () => api.likeChapter(ch.id).then(r => setData({ ...ch, liked: r.liked, likes: r.count })).catch(() => {})
  const bar = (
    <header className="reader-bar">
      <button className="icon" aria-label="Retour" onClick={() => nav(`/serie/${ch.work.id}`)}>‹</button>
      <small className="grow ellipsis">{ch.work.title} · ch. {ch.position}</small>
      {!manga && <><button className="icon" aria-label="Réduire le texte" onClick={() => set({ readerSize: Math.max(14, s.readerSize - 2) })}>A−</button>
        <button className="icon" aria-label="Agrandir le texte" onClick={() => set({ readerSize: Math.min(30, s.readerSize + 2) })}>A+</button></>}
    </header>
  )
  const footer = (
    <>
      <div className="row between reader-like">
        <button className={'btn' + (ch.liked ? '' : ' dark')} onClick={like}>{ch.liked ? '♥ Aimé' : '♡ J’aime'} · {num(ch.likes)}</button>
        <small style={{ opacity: .7 }}>👁 {num(ch.views)}</small>
      </div>
      <nav className="reader-nav">
        {ch.prev_id ? <Link className="btn ghost" to={`/serie/${ch.work.id}/lire/${ch.prev_id}`}>‹ Précédent</Link> : <span />}
        {ch.next_id ? <Link className="btn" to={`/serie/${ch.work.id}/lire/${ch.next_id}`}>Suivant ›</Link> : <Link className="btn" to={`/serie/${ch.work.id}`}>Fin · commentaires</Link>}
      </nav>
      {!ch.next_id && <p className="muted reader-end">Le prochain chapitre n’est pas encore sorti. Mets la série en bibliothèque pour être prévenu.</p>}
    </>
  )

  if (manga) {
    return (
      <div className="reader manga" ref={top}>
        {bar}
        <h2 className="manga-title">{ch.title}</h2>
        {!ch.is_published && <p className="chip">Brouillon : visible par vous seul</p>}
        <div className={'pages' + (s.mangaFit === 'full' ? ' full' : '')}>
          {ch.pages.map((src, i) => <img key={src} src={src} alt={`Page ${i + 1}`} loading={i < 2 ? 'eager' : 'lazy'} decoding="async" />)}
        </div>
        {footer}
      </div>
    )
  }
  return (
    <div className="reader" style={themeStyle(ch.work.theme)}>
      {bar}
      <small style={{ opacity: 0.7 }}>Chapitre {ch.position}</small>
      <h2 style={{ color: ch.work.theme.accent }}>{ch.title}</h2>
      <div className="body-text" style={{ fontSize: s.readerSize }}>{ch.content || 'Ce chapitre est vide.'}</div>
      {footer}
    </div>
  )
}
