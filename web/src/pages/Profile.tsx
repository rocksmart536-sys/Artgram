import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { api } from '../api'
import Art, { Avatar } from '../components/Art'
import Tabs from '../components/Tabs'
import TopBar from '../components/TopBar'
import WorkCard from '../components/WorkCard'
import { useLoad } from '../writing'

// Profil réel : nom, @pseudo et photo viennent de Telegram (synchronisés à chaque connexion).
// /profil = mon profil ; /artiste/:id = le profil d'un autre utilisateur.
export default function Profile() {
  const { id } = useParams()
  const me = useLoad(() => api.me(), [])
  const targetId = id ?? (me.data ? String(me.data.id) : null)
  const real = useLoad(() => (targetId ? api.artist(targetId) : Promise.resolve(null)), [targetId])
  const a = real.data
  const own = !!a && me.data?.id === a.id
  const [tab, setTab] = useState('Dessins')
  const [follow, setFollow] = useState(false)
  const [followers, setFollowers] = useState(0)
  useEffect(() => { if (a) { setFollow(a.is_following); setFollowers(a.followers) } }, [a])
  const toggleFollow = () => { if (a) api.follow(a.id).then(x => { setFollow(x.following); setFollowers(x.followers) }).catch(() => {}) }

  const posts = useLoad(() => (a ? api.posts({ user: a.id }) : Promise.resolve([])), [a?.id])
  const saved = useLoad(() => (own && tab === 'Favoris' ? api.posts({ saved: '1' }) : Promise.resolve([])), [own, tab])
  const works = useLoad(() => (a && tab === 'Écrits' ? api.works({ user: own ? 'me' : a.id }).catch(() => []) : Promise.resolve([])), [a?.id, own, tab])

  if (!a) {
    const err = real.error ?? me.error
    return (<><TopBar title="Profil" back={!!id} profile={false} />{err ? <div className="empty big"><h2>Profil introuvable</h2><p>{err}</p></div> : <p className="empty">Chargement…</p>}</>)
  }
  const tabs = own ? ['Dessins', 'Écrits', 'Favoris'] : ['Dessins', 'Écrits']
  const grid = (list: typeof posts.data) => (
    <>
      <div className="grid3">{list?.map(p => <Link key={p.id} to={`/publication/${p.id}`}><Art hue={285} src={p.image_url} ratio="115/139" round={10} /></Link>)}</div>
      {list && !list.length && <p className="empty">{tab === 'Favoris' ? 'Aucun favori pour l’instant.' : own ? 'Vous n’avez encore rien publié.' : 'Aucune œuvre pour l’instant.'}</p>}
    </>
  )
  return (
    <>
      <TopBar title={own ? 'Profil' : a.name} back={!own} profile={false} right={own ? <><Link className="icon" to="/discussions">✉</Link><Link className="icon" to="/parametres" aria-label="Paramètres">⚙</Link></> : undefined} />
      <div className="profile">
        <Avatar src={a.avatar_url} name={a.name} />
        {own ? <Link to="/nouvelle-publication" className="btn dark">+ Publier</Link> : <button className={'btn' + (follow ? ' ghost' : '')} onClick={toggleFollow}>{follow ? 'Abonné' : 'Suivre'}</button>}
      </div>
      <div className="pad"><b>{a.name}</b><small className="muted block">{a.handle ?? ''}</small></div>
      <div className="stats"><div><b>{a.posts_count + a.works_count}</b><small>Publications</small></div><div><b>{followers}</b><small>Abonnés</small></div><div><b>{a.following}</b><small>Abonnements</small></div></div>
      {a.bio && <p className="pad">{a.bio}</p>}
      <Tabs items={tabs} value={tab} onChange={setTab} />
      {tab === 'Écrits' ? (
        <>
          {own && <Link to="/publier" className="btn wide">+ Publier un écrit</Link>}
          {works.data?.map(w => <WorkCard key={w.id} work={w} />)}
          {works.data && !works.data.length && <p className="empty">Aucun écrit pour l’instant.</p>}
        </>
      ) : tab === 'Favoris' ? grid(saved.data) : grid(posts.data)}
    </>
  )
}
