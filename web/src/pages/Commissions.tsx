import { Link } from 'react-router-dom'
import { api } from '../api'
import { Avatar } from '../components/Art'
import TopBar from '../components/TopBar'
import { useLoad } from '../writing'
// Les commandes ne sont pas encore branchées : on liste les vrais artistes et on renvoie vers leur profil.
export default function Commissions() {
  const { data, loading } = useLoad(() => api.artists(), [])
  const me = useLoad(() => api.me().catch(() => null), [])
  const list = data?.filter(a => a.id !== me.data?.id)
  return (
    <>
      <TopBar title="Commissions" back />
      <p className="pad muted">Les commandes arrivent bientôt. En attendant, découvrez les artistes de la communauté.</p>
      {loading && !data && <p className="empty">Chargement…</p>}
      {list?.map(a => (
        <Link key={a.id} to={`/artiste/${a.id}`} className="card row pad"><Avatar src={a.avatar_url} name={a.name} /><div className="grow"><b>{a.name}</b><small className="muted block">{a.handle ?? ''}</small></div></Link>
      ))}
      {list && !list.length && <p className="empty">Aucun autre artiste pour l’instant.</p>}
    </>
  )
}
