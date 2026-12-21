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
import OrderSheet from '../components/OrderSheet'
import { ordersApi, useOrdersAvailable, type OrderSettings } from '../lib/orders'
import { useT, type Key } from '../i18n'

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
  const { t } = useT()
  // Commandes : le bouton n'apparaît que si le serveur gère les commandes ET que cet artiste les accepte
  const ordersOn = useOrdersAvailable()
  const [orderCfg, setOrderCfg] = useState<OrderSettings | null>(null)
  const [ordering, setOrdering] = useState(false)
  useEffect(() => { if (a) { setFollow(a.is_following); setFollowers(a.followers) } }, [a])
  useEffect(() => {
    setOrderCfg(null)
    if (ordersOn !== true || !a || own || !a.is_author) return
    let live = true
    ordersApi.artistSettings(a.id).then(c => { if (live && c?.enabled) setOrderCfg(c) })
    return () => { live = false }
  }, [ordersOn, a?.id, own, a?.is_author])
  const toggleFollow = () => { if (a) api.follow(a.id).then(x => { setFollow(x.following); setFollowers(x.followers) }).catch(() => {}) }

  const tabs = a ? [
    ...(own || a.series_count ? ['series'] : []), ...(own || a.posts_count ? ['drawings'] : []),
    ...(own || a.oneshots_count ? ['writings'] : []), ...(own || a.tutorials_count ? ['tutos'] : []),
    ...(own ? ['library', 'favorites'] : []),
  ].filter(k => !(own && !a.is_author && ['series', 'drawings', 'writings', 'tutos'].includes(k))) : []
  const current = tabs.includes(tab) ? tab : tabs[0] ?? ''

  const who = a ? (own ? 'me' : a.id) : ''
  const series = useLoad(() => (a && current === 'series' ? api.works({ group: 'series', user: who }) : Promise.resolve([])), [a?.id, current])
  const drawings = useLoad(() => (a && current === 'drawings' ? api.posts({ user: who }) : Promise.resolve([])), [a?.id, current])
  const shorts = useLoad(() => (a && current === 'writings' ? api.works({ group: 'oneshot', user: who }) : Promise.resolve([])), [a?.id, current])
  const tutos = useLoad<Tutorial[]>(() => (a && current === 'tutos' ? api.tutorials({ user: who }) : Promise.resolve([])), [a?.id, current])
  const library = useLoad(() => (own && current === 'library' ? api.works({ saved: '1' }) : Promise.resolve([])), [own, current])
  const favorites = useLoad(() => (own && current === 'favorites' ? api.posts({ saved: '1' }) : Promise.resolve([])), [own, current])

  if (!a) {
    const err = real.error
    return (<><PageHead title={t('prof.title')} back={!!id} />{err ? <div className="empty big"><h2>{t('prof.notFound')}</h2><p>{err}</p></div> : <p className="empty">{t('common.loading')}</p>}</>)
  }
  const grid = (list: typeof drawings.data, empty: string) => (
    <>
      <div className="grid3">{list?.map(p => <Link key={p.id} to={`/publication/${p.id}`}><Art hue={285} src={p.image_url} ratio="115/139" round={10} /></Link>)}</div>
      {list && !list.length && <p className="empty">{empty}</p>}
    </>
  )
  const roles = [a.author_drawing && t('prof.roleDrawing'), a.author_writing && t('prof.roleWriting')].filter(Boolean) as string[]

  return (
    <>
      <PageHead title={own ? t('prof.title') : a.name} back={!own} />
      <div className="profile">
        <Avatar src={a.avatar_url} name={a.name} />
        {own
          ? <div className="row">{a.is_author ? <Link to="/studio" className="btn dark">{t('nav.studio')}</Link> : <button className="btn" onClick={() => becomeAuthor()}>{t('nav.becomeAuthor')}</button>}
              <button className="icon" onClick={() => setEdit(true)} aria-label={t('prof.edit')}>✎</button></div>
          : <div className="row">{orderCfg && <button className="btn dark" onClick={() => setOrdering(true)}>{t('o.order')}</button>}<button className={'btn' + (follow ? ' ghost' : '')} onClick={toggleFollow}>{follow ? t('common.following') : t('common.follow')}</button></div>}
      </div>
      <div className="pad"><b>{a.name}</b><small className="muted block">{a.handle ?? ''}</small>
        <div className="row wchips" style={{ marginTop: 6 }}>
          {a.is_author ? roles.map(r => <span key={r} className="chip ok">{t('prof.authorOf', { r })}</span>) : <span className="chip">{t('prof.reader')}</span>}
          {orderCfg && <span className="chip soon">⭐ {t('o.acceptsChip')}</span>}
        </div>
      </div>
      <div className="stats">
        <div><b>{num(a.posts_count + a.series_count + a.oneshots_count)}</b><small>{t('prof.publications')}</small></div>
        <div><b>{num(followers)}</b><small>{t('prof.followers')}</small></div>
        <div><b>{num(a.following)}</b><small>{t('prof.following')}</small></div>
      </div>
      {a.bio && <p className="pad">{a.bio}</p>}
      {own && !a.is_author && (
        <div className="card cta-card"><b>{t('prof.readerCardTitle')}</b><p className="muted">{t('prof.readerCardText')}</p>
          <button className="btn" onClick={() => becomeAuthor()}>{t('nav.becomeAuthor')}</button></div>
      )}
      {own && a.is_author && !(a.author_drawing && a.author_writing) && (
        <button className="link pad" onClick={() => becomeAuthor([a.author_drawing ? 'writing' : 'drawing'])}>{a.author_drawing ? t('prof.addWriting') : t('prof.addDrawing')}</button>
      )}

      {tabs.length > 0 ? <Tabs items={tabs} value={current} label={k => t(`prof.tab${k[0].toUpperCase()}${k.slice(1)}` as Key)} onChange={setTab} /> : <p className="empty">{t('prof.noPubs')}</p>}
      {current === 'series' && <>{series.data?.map(w => <SeriesCard key={w.id} work={w} studio={own} />)}{series.data && !series.data.length && <p className="empty">{t('prof.noSeries')}</p>}</>}
      {current === 'drawings' && grid(drawings.data, own ? t('prof.noDrawingsMine') : t('prof.noDrawings'))}
      {current === 'writings' && <>{shorts.data?.map(w => <OneShotCard key={w.id} work={w} />)}{shorts.data && !shorts.data.length && <p className="empty">{t('prof.noWritings')}</p>}</>}
      {current === 'tutos' && <>{tutos.data?.map(x => (
        <Link key={x.id} to={`/tuto/${x.id}`} className="card row"><div className="tuto-mini"><Art hue={285} src={thumbOf(x)} ratio="16/9" round={10} /></div><div className="grow"><b>{x.title}</b><small className="muted block">{x.category ?? t('tutos.one')} · 👁 {num(x.views)}</small></div></Link>
      ))}{tutos.data && !tutos.data.length && <p className="empty">{t('prof.noTutos')}</p>}</>}
      {current === 'library' && <>{library.data?.map(w => (w.kind === 'poem' || w.kind === 'text' ? <OneShotCard key={w.id} work={w} /> : <SeriesCard key={w.id} work={w} />))}
        {library.data && !library.data.length && <p className="empty">{t('prof.libEmpty')}</p>}</>}
      {current === 'favorites' && grid(favorites.data, t('prof.favEmpty'))}
      {own && <div className="row pad wrap"><Link className="link" to="/commandes">{t('o.mine')}</Link><button className="link" onClick={() => open('settings')}>{t('prof.settings')}</button></div>}
      {ordering && orderCfg && <OrderSheet artist={{ id: a.id, name: a.name }} settings={orderCfg} onClose={() => setOrdering(false)} />}
      {edit && me && <EditProfileSheet me={me} onClose={() => { setEdit(false); real.reload() }} />}
    </>
  )
}
