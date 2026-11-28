import { useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../api'
import Art, { Avatar } from '../components/Art'
import Tabs from '../components/Tabs'
import TopBar from '../components/TopBar'
import { categories } from '../data'
import { useLoad } from '../writing'
export default function Artists() {
  const [cat, setCat] = useState('Tous')
  const [q, setQ] = useState('')
  const people = useLoad(() => api.artists(q), [q])
  const posts = useLoad(() => api.posts({ cat, q }), [cat, q])
  return (
    <>
      <TopBar title="Artistes" right={<Link className="icon" to="/commissions">🛒</Link>} />
      <label className="search"><input placeholder="Rechercher un artiste" value={q} onChange={e => setQ(e.target.value)} /><span>⌕</span></label>
      {!!people.data?.length && (
        <div className="people">
          {people.data.map(a => (
            <Link key={a.id} to={`/artiste/${a.id}`} className="person"><Avatar src={a.avatar_url} name={a.name} /><b>{a.name}</b><small className="muted block">{a.handle ?? ''}</small></Link>
          ))}
        </div>
      )}
      <Tabs items={categories} value={cat} onChange={setCat} />
      <div className="grid2">
        {posts.data?.map(p => (
          <Link key={p.id} to={`/publication/${p.id}`} className="tile">
            <Art hue={285} src={p.image_url} ratio="3/4" round={14} /><span className="tile-like">♥ {p.likes}</span>
          </Link>
        ))}
      </div>
      {posts.data && !posts.data.length && <p className="empty">Aucune œuvre trouvée.</p>}
    </>
  )
}
