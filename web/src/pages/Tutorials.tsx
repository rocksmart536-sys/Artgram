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

export const thumbOf = (t: Tutorial) => t.thumb_url ?? (t.video.type === 'youtube' && t.video.id ? `https://i.ytimg.com/vi/${t.video.id}/hqdefault.jpg` : undefined)

/** Tutos : vidéos des auteurs (comment dessiner, colorier, écrire…). Lecture pour tous, publication réservée aux auteurs. */
export default function Tutorials() {
  const { can } = useMe()
  const { becomeAuthor } = usePanels()
  const [cat, setCat] = useState('Tout')
  const [q, setQ] = useState('')
  const meta = useLoad(() => api.meta(), [])
  const list = useLoad(() => api.tutorials({ cat, q }), [cat, q])
  return (
    <>
      <PageHead title="Tutos" right={can('any') ? <Link className="btn" to="/studio/tuto">+ Tuto</Link> : <button className="btn ghost" onClick={() => becomeAuthor()}>Publier</button>} />
      <label className="search"><input placeholder="Rechercher un tuto" value={q} onChange={e => setQ(e.target.value)} /><span>⌕</span></label>
      {meta.data && <Tabs items={['Tout', ...meta.data.tutorialCategories]} value={cat} onChange={setCat} />}
      {list.data?.map(t => (
        <Link key={t.id} to={`/tuto/${t.id}`} className="card">
          <div className="thumb"><Art hue={285} src={thumbOf(t)} ratio="16/9" /><span className="play">▶</span></div>
          <p className="pad"><b>{t.title}</b></p>
          <div className="row pad"><Avatar src={t.author_avatar} name={t.author_name} className="mini" /><small className="muted">{t.author_name} · {t.category ?? 'Tuto'} · 👁 {num(t.views)} · ♥ {num(t.likes)} · {timeAgo(t.created_at)}</small></div>
        </Link>
      ))}
      {list.data && !list.data.length && <div className="empty big"><h2>Aucun tuto</h2><p>Les auteurs partagent ici leurs techniques en vidéo.</p></div>}
      {list.error && <p className="empty">{list.error}</p>}
    </>
  )
}
