import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { api, type Tutorial } from '../api'
import Art, { Avatar } from '../components/Art'
import EditProfileSheet from '../components/EditProfileSheet'
import PageHead from '../components/PageHead'
import Tabs from '../components/Tabs'
import { OneShotCard, SeriesCard } from '../components/WorkCard'
import { thumbOf } from './Tutorials'
import { num } from '../lib/format'
import { useLoad } from '../lib/useLoad'
import { useMe } from '../lib/me'
import { usePanels } from '../lib/panels'

// /profil = mon profil ; /artiste/:id = le profil d'un autre utilisateur.
export default function Profile() {
  const { id } = useParams()
  const { me } = useMe()
  const { becomeAuthor, open } = usePanels()
  const targetId = id ?? (me ? String(me.id) : null)
  const real = useLoad(() => (targetId ? api.artist(targetId) : Promise.resolve(null)), [targetId])
  const a = real.data
  const own = !!a && me?.id === a.id
  const [tab, setTab] = useState('')
  const [follow, setFollow] = useState(false)
  const [followers, setFollowers] = useState(0)
  const [edit, setEdit] = useState(false)
  useEffect(() => { if (a) { setFollow(a.is_following); setFollowers(a.followers) } }, [a])
  const toggleFollow = () => { if (a) api.follow(a.id).then(x => { setFollow(x.following); setFollowers(x.followers) }).catch(() => {}) }

  const tabs = a ? [
    ...(own || a.series_count ? ['Séries'] : []), ...(own || a.posts_count ? ['Dessins'] : []),
    ...(own || a.oneshots_count ? ['Écrits'] : []), ...(own || a.tutorials_count ? ['Tutos'] : []),
    ...(own ? ['Bibliothèque', 'Favoris'] : []),
  ].filter(t => !(own && !a.is_author && ['Séries', 'Dessins', 'Écrits', 'Tutos'].includes(t))) : []
  const current = tabs.includes(tab) ? tab : tabs[0] ?? ''

  const who = a ? (own ? 'me' : a.id) : ''
  const series = useLoad(() => (a && current === 'Séries' ? api.works({ group: 'series', user: who }) : Promise.resolve([])), [a?.id, current])
  const drawings = useLoad(() => (a && current === 'Dessins' ? api.posts({ user: who }) : Promise.resolve([])), [a?.id, current])
  const shorts = useLoad(() => (a && current === 'Écrits' ? api.works({ group: 'oneshot', user: who }) : Promise.resolve([])), [a?.id, current])
  const tutos = useLoad<Tutorial[]>(() => (a && current === 'Tutos' ? api.tutorials({ user: who }) : Promise.resolve([])), [a?.id, current])
  const library = useLoad(() => (own && current === 'Bibliothèque' ? api.works({ saved: '1' }) : Promise.resolve([])), [own, current])
  const favorites = useLoad(() => (own && current === 'Favoris' ? api.posts({ saved: '1' }) : Promise.resolve([])), [own, current])

  if (!a) {
    const err = real.error
    return (<><PageHead title="Profil" back={!!id} />{err ? <div className="empty big"><h2>Profil introuvable</h2><p>{err}</p></div> : <p className="empty">Chargement…</p>}</>)
  }
  const grid = (list: typeof drawings.data, empty: string) => (
    <>
      <div className="grid3">{list?.map(p => <Link key={p.id} to={`/publication/${p.id}`}><Art hue={285} src={p.image_url} ratio="115/139" round={10} /></Link>)}</div>
      {list && !list.length && <p className="empty">{empty}</p>}
    </>
  )
  const roles = [a.author_drawing && 'Dessin et manga', a.author_writing && 'Livres et poèmes'].filter(Boolean) as string[]

  return (
    <>
      <PageHead title={own ? 'Profil' : a.name} back={!own} />
      <div className="profile">
        <Avatar src={a.avatar_url} name={a.name} />
        {own
          ? <div className="row">{a.is_author ? <Link to="/studio" className="btn dark">Mon studio</Link> : <button className="btn" onClick={() => becomeAuthor()}>Devenir auteur</button>}
              <button className="icon" onClick={() => setEdit(true)} aria-label="Modifier le profil">✎</button></div>
          : <button className={'btn' + (follow ? ' ghost' : '')} onClick={toggleFollow}>{follow ? 'Abonné' : 'Suivre'}</button>}
      </div>
      <div className="pad"><b>{a.name}</b><small className="muted block">{a.handle ?? ''}</small>
        <div className="row wchips" style={{ marginTop: 6 }}>
          {a.is_author ? roles.map(r => <span key={r} className="chip ok">Auteur · {r}</span>) : <span className="chip">Lecteur</span>}
        </div>
      </div>
      <div className="stats">
        <div><b>{num(a.posts_count + a.series_count + a.oneshots_count)}</b><small>Publications</small></div>
        <div><b>{num(followers)}</b><small>Abonnés</small></div>
        <div><b>{num(a.following)}</b><small>Abonnements</small></div>
      </div>
      {a.bio && <p className="pad">{a.bio}</p>}
      {own && !a.is_author && (
        <div className="card cta-card"><b>Compte lecteur</b><p className="muted">Tu peux lire, aimer, commenter et suivre. Pour publier des mangas, des dessins, des livres ou des poèmes, deviens auteur.</p>
          <button className="btn" onClick={() => becomeAuthor()}>Devenir auteur</button></div>
      )}
      {own && a.is_author && !(a.author_drawing && a.author_writing) && (
        <button className="link pad" onClick={() => becomeAuthor([a.author_drawing ? 'writing' : 'drawing'])}>+ Ajouter {a.author_drawing ? 'les livres et poèmes' : 'les dessins et mangas'}</button>
      )}

      {tabs.length > 0 ? <Tabs items={tabs} value={current} onChange={setTab} /> : <p className="empty">Aucune publication pour l’instant.</p>}
      {current === 'Séries' && <>{series.data?.map(w => <SeriesCard key={w.id} work={w} studio={own} />)}{series.data && !series.data.length && <p className="empty">Aucune série.</p>}</>}
      {current === 'Dessins' && grid(drawings.data, own ? 'Vous n’avez encore rien publié.' : 'Aucun dessin.')}
      {current === 'Écrits' && <>{shorts.data?.map(w => <OneShotCard key={w.id} work={w} />)}{shorts.data && !shorts.data.length && <p className="empty">Aucun écrit.</p>}</>}
      {current === 'Tutos' && <>{tutos.data?.map(t => (
        <Link key={t.id} to={`/tuto/${t.id}`} className="card row"><div className="tuto-mini"><Art hue={285} src={thumbOf(t)} ratio="16/9" round={10} /></div><div className="grow"><b>{t.title}</b><small className="muted block">{t.category ?? 'Tuto'} · 👁 {num(t.views)}</small></div></Link>
      ))}{tutos.data && !tutos.data.length && <p className="empty">Aucun tuto.</p>}</>}
      {current === 'Bibliothèque' && <>{library.data?.map(w => (w.kind === 'poem' || w.kind === 'text' ? <OneShotCard key={w.id} work={w} /> : <SeriesCard key={w.id} work={w} />))}
        {library.data && !library.data.length && <p className="empty">Ta bibliothèque est vide. Ajoute des séries pour être prévenu de chaque nouveau chapitre.</p>}</>}
      {current === 'Favoris' && grid(favorites.data, 'Aucun dessin en favori pour l’instant.')}
      {own && <button className="link pad" onClick={() => open('settings')}>Paramètres</button>}
      {edit && me && <EditProfileSheet me={me} onClose={() => { setEdit(false); real.reload() }} />}
    </>
  )
}
