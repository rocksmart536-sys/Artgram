import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { api } from '../api'
import { themeStyle, useLoad } from '../writing'

const KEY = 'artgram.readerSize'
const getSize = () => { try { return Number(localStorage.getItem(KEY)) || 18 } catch { return 18 } }

export default function Reader() {
  const { id, cid } = useParams()
  const { data: ch, error, loading } = useLoad(() => api.chapter(cid!), [cid])
  const [size, setSize] = useState(getSize)
  useEffect(() => { try { localStorage.setItem(KEY, String(size)) } catch { /* ignoré */ } }, [size])
  useEffect(() => { window.scrollTo(0, 0) }, [cid])
  if (loading && !ch) return <p className="empty">Chargement…</p>
  if (error || !ch) return <div className="empty big"><h2>Chapitre introuvable</h2><p>{error}</p><Link className="btn" to={`/ecrits/${id}`}>Retour</Link></div>
  return (
    <div className="reader" style={themeStyle(ch.work.theme)}>
      <header className="reader-bar">
        <Link to={`/ecrits/${ch.work.id}`} className="icon" aria-label="Retour">‹</Link>
        <small className="grow ellipsis">{ch.work.title}</small>
        <button className="icon" aria-label="Réduire le texte" onClick={() => setSize(s => Math.max(14, s - 2))}>A−</button>
        <button className="icon" aria-label="Agrandir le texte" onClick={() => setSize(s => Math.min(30, s + 2))}>A+</button>
      </header>
      <small style={{ opacity: 0.7 }}>Chapitre {ch.position}</small>
      <h2 style={{ color: ch.work.theme.accent }}>{ch.title}</h2>
      <div className="body-text" style={{ fontSize: size }}>{ch.content || 'Ce chapitre est vide.'}</div>
      <nav className="reader-nav">
        {ch.prev_id ? <Link className="btn ghost" to={`/ecrits/${ch.work.id}/lire/${ch.prev_id}`}>‹ Précédent</Link> : <span />}
        {ch.next_id ? <Link className="btn" to={`/ecrits/${ch.work.id}/lire/${ch.next_id}`}>Suivant ›</Link> : <Link className="btn" to={`/ecrits/${ch.work.id}`}>Fin</Link>}
      </nav>
    </div>
  )
}
