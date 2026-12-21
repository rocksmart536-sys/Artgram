import { Link } from 'react-router-dom'
import { api, type Sector } from '../../api'
import AuthorGate from '../../components/AuthorGate'
import PageHead from '../../components/PageHead'
import { SeriesCard } from '../../components/WorkCard'
import { num } from '../../lib/format'
import { useLoad } from '../../lib/useLoad'
import { useMe } from '../../lib/me'
import { usePanels } from '../../lib/panels'
import { useT, type Key } from '../../i18n'

type Action = { to: string; icon: string; title: Key; hint: Key }
const DRAWING: Action[] = [
  { to: '/studio/serie/nouvelle?type=manga', icon: '📚', title: 'studio.manga', hint: 'studio.mangaHint' },
  { to: '/studio/dessin', icon: '🎨', title: 'studio.drawingOne', hint: 'studio.drawingHint' },
]
const WRITING: Action[] = [
  { to: '/studio/serie/nouvelle?type=book', icon: '📖', title: 'studio.book', hint: 'studio.bookHint' },
  { to: '/studio/ecrit', icon: '✒', title: 'studio.poem', hint: 'studio.poemHint' },
]

/** Le studio : tout ce qu'un auteur publie, et ce qu'il peut créer dans ses secteurs. */
export default function Studio() {
  const { me, can } = useMe()
  const { becomeAuthor } = usePanels()
  const { t } = useT()
  const stats = useLoad(() => (me ? api.artist(me.id) : Promise.resolve(null)), [me?.id])
  const series = useLoad(() => api.works({ group: 'series', user: 'me' }), [])
  const a = stats.data

  const block = (sector: Sector, title: string, actions: Action[]) => (
    <section>
      <h2 className="sec-h">{title}</h2>
      {can(sector)
        ? actions.map(x => <Link key={x.to} to={x.to} className="card choice"><span className="plus">{x.icon}</span><div><b>{t(x.title)}</b><small className="muted block">{t(x.hint)}</small></div></Link>)
        : <button className="card choice locked" onClick={() => becomeAuthor([sector])}><span className="plus">＋</span><div><b>{t('studio.activate')}</b><small className="muted block">{sector === 'drawing' ? t('studio.activateDrawing') : t('studio.activateWriting')}</small></div></button>}
    </section>
  )

  return (
    <AuthorGate sector="any" title={t('nav.studio')}>
      <PageHead title={t('nav.studio')} back />
      {a && (
        <div className="stats">
          <div><b>{num(a.series_count)}</b><small>{t('studio.stats.series')}</small></div>
          <div><b>{num(a.posts_count + a.oneshots_count)}</b><small>{t('studio.stats.works')}</small></div>
          <div><b>{num(a.tutorials_count)}</b><small>{t('studio.stats.tutos')}</small></div>
          <div><b>{num(a.followers)}</b><small>{t('studio.stats.followers')}</small></div>
        </div>
      )}
      {block('drawing', t('studio.drawing'), DRAWING)}
      {block('writing', t('studio.writing'), WRITING)}
      <section>
        <h2 className="sec-h">{t('studio.tutosTitle')}</h2>
        <Link to="/studio/tuto" className="card choice"><span className="plus">🎓</span><div><b>{t('studio.tuto')}</b><small className="muted block">{t('studio.tutoHint')}</small></div></Link>
      </section>
      <section>
        <h2 className="sec-h">{t('o.title')}</h2>
        <Link to="/studio/commandes" className="card choice"><span className="plus">⭐</span><div><b>{t('o.title')}</b><small className="muted block">{t('o.studioHint')}</small></div></Link>
      </section>
      <section>
        <h2 className="sec-h">{t('studio.mySeries')}</h2>
        {series.data?.map(w => (
          <div key={w.id}>
            <SeriesCard work={w} studio />
            <div className="row pad wrap" style={{ marginTop: -8 }}>
              <Link to={`/studio/serie/${w.id}/chapitre/nouveau`} className="btn">{t('series.addChapter')}</Link>
              <Link to={`/studio/serie/${w.id}`} className="btn dark">{t('studio.manageBtn')}</Link>
            </div>
          </div>
        ))}
        {series.data && !series.data.length && <p className="empty">{t('studio.noSeries')}</p>}
      </section>
    </AuthorGate>
  )
}
