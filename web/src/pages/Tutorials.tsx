import { useState } from 'react'
import { Link } from 'react-router-dom'
import { api, type Tutorial } from '../api'
import Art, { Avatar } from '../components/Art'
import PageHead from '../components/PageHead'
import Tabs from '../components/Tabs'
import { num, timeAgo } from '../lib/format'
import { useLoad } from '../lib/useLoad'
import { useMe } from '../lib/me'
import { usePanels } from '../lib/panels'
import { useT } from '../i18n'

export const thumbOf = (t: Tutorial) => t.thumb_url ?? (t.video.type === 'youtube' && t.video.id ? `https://i.ytimg.com/vi/${t.video.id}/hqdefault.jpg` : undefined)

/** Tutos : vidéos des auteurs (comment dessiner, colorier, écrire…). Lecture pour tous, publication réservée aux auteurs. */
export default function Tutorials() {
  const { t: tr } = useT()
  const { can } = useMe()
  const { becomeAuthor } = usePanels()
  const [cat, setCat] = useState('__all__')
  const [q, setQ] = useState('')
  const meta = useLoad(() => api.meta(), [])
  const list = useLoad(() => api.tutorials({ cat: cat === '__all__' ? 'Tout' : cat, q }), [cat, q])
  return (
    <>
      <PageHead title={tr('tutos.title')} right={can('any') ? <Link className="btn" to="/studio/tuto">{tr('tutos.add')}</Link> : <button className="btn ghost" onClick={() => becomeAuthor()}>{tr('common.publish')}</button>} />
      <label className="search"><input placeholder={tr('tutos.search')} value={q} onChange={e => setQ(e.target.value)} /><span>⌕</span></label>
      {meta.data && <Tabs items={['__all__', ...meta.data.tutorialCategories]} value={cat} label={v => (v === '__all__' ? tr('common.allF') : v)} onChange={setCat} />}
      {list.data?.map(t => (
        <Link key={t.id} to={`/tuto/${t.id}`} className="card">
          <div className="thumb"><Art hue={285} src={thumbOf(t)} ratio="16/9" /><span className="play">▶</span></div>
          <p className="pad"><b>{t.title}</b></p>
          <div className="row pad"><Avatar src={t.author_avatar} name={t.author_name} className="mini" /><small className="muted">{t.author_name} · {t.category ?? tr('tutos.one')} · 👁 {num(t.views)} · ♥ {num(t.likes)} · {timeAgo(t.created_at)}</small></div>
        </Link>
      ))}
      {list.data && !list.data.length && <div className="empty big"><h2>{tr('tutos.emptyTitle')}</h2><p>{tr('tutos.emptyText')}</p></div>}
      {list.error && <p className="empty">{list.error}</p>}
    </>
  )
}
