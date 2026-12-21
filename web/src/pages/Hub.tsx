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
import { useT } from '../i18n'

const TABS = ['drawings', 'poems', 'authors']
const CAT_ALL = '__all__'

/** Hub : les pièces uniques que l'on peut aimer et commenter (dessins, croquis, poèmes, textes) et les auteurs. */
export default function Hub() {
  const { t, tn } = useT()
  const { can } = useMe()
  const { becomeAuthor } = usePanels()
  const [tab, setTab] = useState(TABS[0])
  const [cat, setCat] = useState(CAT_ALL)
  const [sort, setSort] = useState('recent')
  const [q, setQ] = useState('')
  const [dq, setDq] = useState('')
  useEffect(() => { const t = setTimeout(() => setDq(q), 300); return () => clearTimeout(t) }, [q])
  const meta = useLoad(() => api.meta(), [])
  const order = sort === 'popular' ? 'popular' : undefined
  const posts = useLoad(() => (tab === TABS[0] ? api.posts({ cat: cat === CAT_ALL ? 'Tous' : cat, q: dq, sort: order }) : Promise.resolve([])), [tab, cat, dq, order])
  const shorts = useLoad(() => (tab === TABS[1] ? api.works({ group: 'oneshot', q: dq, sort: order }) : Promise.resolve([])), [tab, dq, order])
  const people = useLoad(() => (tab === TABS[2] ? api.artists({ q: dq }) : Promise.resolve([])), [tab, dq])

  const write = tab === TABS[1] ? 'writing' : 'drawing'
  const add = can(write) ? (tab === TABS[1] ? '/studio/ecrit' : '/studio/dessin') : null

  return (
    <>
      <PageHead title={t('nav.hub')} right={tab !== TABS[2] ? (add ? <Link className="btn" to={add}>+ {t('common.publish')}</Link> : <button className="btn ghost" onClick={() => becomeAuthor([write])}>{t('common.publish')}</button>) : undefined} />
      <label className="search"><input placeholder={tab === TABS[2] ? t('hub.searchAuthor') : t('read.search')} value={q} onChange={e => setQ(e.target.value)} /><span>⌕</span></label>
      <Tabs items={TABS} value={tab} label={v => t(v === 'drawings' ? 'hub.tabDrawings' : v === 'poems' ? 'hub.tabPoems' : 'hub.tabAuthors')} onChange={setTab} />

      {tab === TABS[0] && (
        <>
          {meta.data && <Tabs items={[CAT_ALL, ...meta.data.postCategories]} value={cat} label={v => (v === CAT_ALL ? t('common.all') : v)} onChange={setCat} />}
          <Tabs items={['recent', 'popular']} value={sort} label={v => t(v === 'recent' ? 'hub.sortRecent' : 'hub.sortPopular')} onChange={setSort} />
          {posts.data?.map(p => <PostCard key={p.id} post={p} />)}
          {posts.data && !posts.data.length && <div className="empty big"><h2>{t('hub.emptyDrawings')}</h2><p>{t('hub.emptyDrawingsText')}</p></div>}
        </>
      )}

      {tab === TABS[1] && (
        <>
          <Tabs items={['recent', 'popular']} value={sort} label={v => t(v === 'recent' ? 'hub.sortRecent' : 'hub.sortPopular')} onChange={setSort} />
          {shorts.data?.map(w => <OneShotCard key={w.id} work={w} />)}
          {shorts.data && !shorts.data.length && <div className="empty big"><h2>{t('hub.emptyPoems')}</h2><p>{t('hub.emptyPoemsText')}</p></div>}
        </>
      )}

      {tab === TABS[2] && (
        <>
          {people.data?.map(a => (
            <Link key={a.id} to={`/artiste/${a.id}`} className="card row pad">
              <Avatar src={a.avatar_url} name={a.name} />
              <div className="grow"><b>{a.name}</b><small className="muted block">{a.handle ?? ''}</small>
                <small className="muted">{[a.author_drawing && t('prof.roleDrawing'), a.author_writing && t('prof.roleWriting')].filter(Boolean).join(' · ')} · {tn('hub.followers', a.followers)}</small></div>
            </Link>
          ))}
          {people.data && !people.data.length && <p className="empty">{t('hub.emptyAuthors')}</p>}
        </>
      )}
      {(posts.error || shorts.error || people.error) && <p className="empty">{posts.error ?? shorts.error ?? people.error}</p>}
    </>
  )
}
