import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../api'
import { Avatar } from '../components/Art'
import PageHead from '../components/PageHead'
import PostCard from '../components/PostCard'
import Tabs from '../components/Tabs'
import { OneShotCard } from '../components/WorkCard'
import { useLoad } from '../lib/useLoad'
import { useMe } from '../lib/me'
import { usePanels } from '../lib/panels'

const TABS = ['Dessins', 'Poèmes et textes', 'Auteurs']

/** Hub : les pièces uniques que l'on peut aimer et commenter (dessins, croquis, poèmes, textes) et les auteurs. */
export default function Hub() {
  const { can } = useMe()
  const { becomeAuthor } = usePanels()
  const [tab, setTab] = useState(TABS[0])
  const [cat, setCat] = useState('Tous')
  const [sort, setSort] = useState('Récents')
  const [q, setQ] = useState('')
  const [dq, setDq] = useState('')
  useEffect(() => { const t = setTimeout(() => setDq(q), 300); return () => clearTimeout(t) }, [q])
  const meta = useLoad(() => api.meta(), [])
  const order = sort === 'Populaires' ? 'popular' : undefined
  const posts = useLoad(() => (tab === TABS[0] ? api.posts({ cat, q: dq, sort: order }) : Promise.resolve([])), [tab, cat, dq, order])
  const shorts = useLoad(() => (tab === TABS[1] ? api.works({ group: 'oneshot', q: dq, sort: order }) : Promise.resolve([])), [tab, dq, order])
  const people = useLoad(() => (tab === TABS[2] ? api.artists({ q: dq }) : Promise.resolve([])), [tab, dq])

  const write = tab === TABS[1] ? 'writing' : 'drawing'
  const add = can(write) ? (tab === TABS[1] ? '/studio/ecrit' : '/studio/dessin') : null

  return (
    <>
      <PageHead title="Hub" right={tab !== TABS[2] ? (add ? <Link className="btn" to={add}>+ Publier</Link> : <button className="btn ghost" onClick={() => becomeAuthor([write])}>Publier</button>) : undefined} />
      <label className="search"><input placeholder={tab === TABS[2] ? 'Rechercher un auteur' : 'Titre, auteur…'} value={q} onChange={e => setQ(e.target.value)} /><span>⌕</span></label>
      <Tabs items={TABS} value={tab} onChange={setTab} />

      {tab === TABS[0] && (
        <>
          {meta.data && <Tabs items={['Tous', ...meta.data.postCategories]} value={cat} onChange={setCat} />}
          <Tabs items={['Récents', 'Populaires']} value={sort} onChange={setSort} />
          {posts.data?.map(p => <PostCard key={p.id} post={p} />)}
          {posts.data && !posts.data.length && <div className="empty big"><h2>Aucun dessin</h2><p>Les dessins et croquis des auteurs apparaissent ici.</p></div>}
        </>
      )}

      {tab === TABS[1] && (
        <>
          <Tabs items={['Récents', 'Populaires']} value={sort} onChange={setSort} />
          {shorts.data?.map(w => <OneShotCard key={w.id} work={w} />)}
          {shorts.data && !shorts.data.length && <div className="empty big"><h2>Aucun poème</h2><p>Les poèmes et textes courts apparaissent ici.</p></div>}
        </>
      )}

      {tab === TABS[2] && (
        <>
          {people.data?.map(a => (
            <Link key={a.id} to={`/artiste/${a.id}`} className="card row pad">
              <Avatar src={a.avatar_url} name={a.name} />
              <div className="grow"><b>{a.name}</b><small className="muted block">{a.handle ?? ''}</small>
                <small className="muted">{[a.author_drawing && 'Dessin et manga', a.author_writing && 'Livres et poèmes'].filter(Boolean).join(' · ')} · {a.followers} abonné{a.followers > 1 ? 's' : ''}</small></div>
            </Link>
          ))}
          {people.data && !people.data.length && <p className="empty">Aucun auteur trouvé.</p>}
        </>
      )}
      {(posts.error || shorts.error || people.error) && <p className="empty">{posts.error ?? shorts.error ?? people.error}</p>}
    </>
  )
}
