import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import Art, { Avatar } from '../components/Art'
import Tabs from '../components/Tabs'
import TopBar from '../components/TopBar'
import { artist, posts } from '../data'
import { api } from '../api'
import WorkCard from '../components/WorkCard'
import { useLoad } from '../writing'

function ProfileWorks({ user }: { user: string }) {
  const { data, loading } = useLoad(() => api.works({ user }).catch(() => []), [user])
  return (
    <>
      {user === 'me' && <Link to="/publier" className="btn wide">+ Publier un écrit</Link>}
      {loading && !data && <p className="empty">Chargement…</p>}
      {data?.map(w => <WorkCard key={w.id} work={w} />)}
      {data && !data.length && <p className="empty">Aucun écrit pour l’instant.</p>}
    </>
  )
}
export default function Profile() {
  const { id } = useParams()
  const numeric = !!id && /^\d+$/.test(id)
  const real = useLoad(() => (numeric ? api.artist(id!) : Promise.resolve(null)), [id])
  const meId = useLoad(() => api.me().catch(() => null), [])
  const mock = artist(id ?? 'leanime')
  const r = real.data
  const a = r ? { ...mock, id: String(r.id), name: r.name, handle: r.handle ?? '', bio: r.bio, src: r.avatar_url ?? undefined } : mock
  const own = (!id || id === 'leanime') || (!!r && String(meId.data?.id) === String(r.id))
  const [tab, setTab] = useState('Mes dessins')
  const [follow, setFollow] = useState(false)
  useEffect(() => { if (r) setFollow(r.is_following) }, [r])
  const toggleFollow = () => { if (r) api.follow(r.id).then(x => setFollow(x.following)).catch(() => {}); else setFollow(f => !f) }
  const list = numeric ? [] : posts.filter(p => p.artist === a.id)
  const shown = tab === 'Mes dessins' ? list : tab === 'Favoris' ? posts.slice(0, 3) : []
  return (
    <>
      <TopBar title={own ? 'Profil' : a.name} back={!own} right={own ? <Link className="icon" to="/discussions">✉</Link> : undefined} />
      <div className="profile">
        <Avatar hue={a.hue} src={a.src} />
        {own ? <button className="btn dark">Modifier</button> : <button className={'btn' + (follow ? ' ghost' : '')} onClick={toggleFollow}>{follow ? 'Abonné' : 'Suivre'}</button>}
      </div>
      <div className="pad"><b>{a.name}</b><small className="muted block">{a.handle}</small></div>
      {r
        ? <div className="stats"><div><b>{r.posts_count + r.works_count}</b><small>Publications</small></div><div><b>{r.followers}</b><small>Abonnés</small></div><div><b>{r.following}</b><small>Abonnements</small></div></div>
        : <div className="stats"><div><b>24</b><small>Publications</small></div><div><b>128,4k</b><small>Abonnés</small></div><div><b>39</b><small>Abonnements</small></div></div>}
      <p className="pad">{a.bio}</p>
      <Tabs items={['Mes dessins', 'Écrits', 'Commandes', 'Favoris']} value={tab} onChange={setTab} />
      {tab === 'Écrits' ? <ProfileWorks user={numeric ? id! : own ? 'me' : 'none'} /> : tab === 'Commandes' ? <Link to="/commissions" className="btn wide">Voir mes commandes</Link> : (
        <div className="grid3">{shown.map(p => <Link key={p.id} to={`/publication/${p.id}`}><Art hue={p.hue} src={p.src} ratio="115/139" round={10} /></Link>)}</div>
      )}
    </>
  )
}
