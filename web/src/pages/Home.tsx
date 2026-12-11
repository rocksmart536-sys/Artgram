import { useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../api'
import PostCard from '../components/PostCard'
import Tabs from '../components/Tabs'
import { categories } from '../data'
import { useLoad } from '../writing'
export default function Home() {
  const [cat, setCat] = useState('Tous')
  const [q, setQ] = useState('')
  const { data, loading, error } = useLoad(() => api.posts({ cat, q }), [cat, q])
  return (
    <>
      <section
        className="hero"
        style={{
          backgroundImage: "linear-gradient(rgba(0,0,0,0.25), rgba(0,0,0,0.25)), url('/images/banner.jpg')",
          backgroundSize: 'cover',
          backgroundPosition: 'center',
        }}
      >
        <h2>Bienvenue sur Artgram</h2>
        <Link to="/artistes" className="btn">Explorer</Link>
        <div className="hero-links"><Link to="/notifications" className="icon">🔔</Link><Link to="/discussions" className="icon">✉</Link><Link to="/profil" className="icon" aria-label="Profil">☺</Link></div>
      </section>
      <label className="search"><input placeholder="Rechercher un dessin ou un artiste" value={q} onChange={e => setQ(e.target.value)} /><span>⌕</span></label>
      <Tabs items={categories} value={cat} onChange={setCat} />
      {loading && !data && <p className="empty">Chargement…</p>}
      {error && <p className="empty">{error}</p>}
      {data?.map(p => <PostCard key={p.id} post={p} />)}
      {data && !data.length && (
        <div className="empty big"><h2>Rien à voir pour l’instant</h2><p>Soyez le premier à publier une œuvre.</p><Link to="/nouvelle-publication" className="btn">Publier un dessin</Link></div>
      )}
    </>
  )
}
