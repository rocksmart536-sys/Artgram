import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../api'
import Tabs from '../components/Tabs'
import TopBar from '../components/TopBar'
import WorkCard from '../components/WorkCard'
import { useLoad } from '../writing'

const KINDS: Record<string, string | undefined> = { Tout: undefined, Poèmes: 'poem', Livres: 'book', Textes: 'text' }

export default function Writings() {
  const [kind, setKind] = useState('Tout')
  const [genre, setGenre] = useState('Tous')
  const [sort, setSort] = useState('Récents')
  const [q, setQ] = useState('')
  const [dq, setDq] = useState('')
  useEffect(() => { const t = setTimeout(() => setDq(q), 300); return () => clearTimeout(t) }, [q])
  const meta = useLoad(() => api.meta(), [])
  const list = useLoad(
    () => api.works({ kind: KINDS[kind], genre: genre === 'Tous' ? undefined : genre, q: dq, sort: sort === 'Populaires' ? 'popular' : undefined }),
    [kind, genre, dq, sort])
  return (
    <>
      <TopBar title="Écrits" right={<Link className="icon" to="/ecrits/nouveau" aria-label="Écrire">＋</Link>} />
      <label className="search"><input placeholder="Titre, auteur…" value={q} onChange={e => setQ(e.target.value)} /><span>⌕</span></label>
      <Tabs items={Object.keys(KINDS)} value={kind} onChange={setKind} />
      {meta.data && <Tabs items={['Tous', ...meta.data.genres]} value={genre} onChange={setGenre} />}
      <Tabs items={['Récents', 'Populaires']} value={sort} onChange={setSort} />
      {list.loading && !list.data && <p className="empty">Chargement…</p>}
      {list.error && <div className="empty"><p>{list.error}</p><button className="btn" onClick={list.reload}>Réessayer</button></div>}
      {list.data?.map(w => <WorkCard key={w.id} work={w} />)}
      {list.data && !list.data.length && (
        <div className="empty big"><h2>Rien ici pour l’instant</h2><p>Soyez le premier à publier un poème ou un livre.</p><Link to="/ecrits/nouveau" className="btn">Écrire</Link></div>
      )}
    </>
  )
}
