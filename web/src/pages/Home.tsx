import { Link } from 'react-router-dom'
import { api, type LatestChapter } from '../api'
import { Cover } from '../components/WorkCard'
import PublishFab from '../components/PublishFab'
import PostCard from '../components/PostCard'
import { SeriesCard } from '../components/WorkCard'
import { kindLabel, timeAgo } from '../lib/format'
import { recentProgress } from '../lib/progress'
import { useLoad } from '../lib/useLoad'
import { useMe } from '../lib/me'
import { usePanels } from '../lib/panels'
import { useT } from '../i18n'

const chapterLink = (c: LatestChapter) => `/serie/${c.work_id}/lire/${c.id}`

export default function Home() {
  const { me } = useMe()
  const { t } = useT()
  const { becomeAuthor } = usePanels()
  const latest = useLoad(() => api.latestChapters(10), [])
  const popular = useLoad(() => api.works({ group: 'series', sort: 'popular', limit: 4 }), [])
  const drawings = useLoad(() => api.posts({ limit: 12 }), [])
  const resume = recentProgress(8)

  return (
    <>
      <section className="hero">
        <img src="/logo.png" alt="" />
        <div>
          <h2>{t('home.heroTitle')}</h2>
          <p>{t('home.heroText')}</p>
          <Link to="/lire" className="btn sm">{t('home.start')}</Link>
        </div>
      </section>

      {me && !me.is_author && (
        <button className="card choice cta" onClick={() => becomeAuthor()}>
          <span className="plus">✎</span>
          <div><b>{t('home.ctaTitle')}</b><small className="muted block">{t('home.ctaText')}</small></div>
        </button>
      )}

      {resume.length > 0 && (
        <section>
          <h2 className="sec-h">{t('home.resume')}</h2>
          <div className="strip">
            {resume.map(p => (
              <Link key={p.workId} to={`/serie/${p.workId}/lire/${p.chapterId}`} className="strip-card">
                <Cover work={{ title: p.title, cover_url: p.cover, theme: undefined as never }} />
                <b className="ellipsis">{p.title}</b><small className="muted">{t('home.chapter', { n: p.position })}</small>
              </Link>
            ))}
          </div>
        </section>
      )}

      <section>
        <div className="row between"><h2 className="sec-h">{t('home.newChapters')}</h2><Link to="/lire" className="link">{t('common.seeAll')}</Link></div>
        {latest.data && !latest.data.length && <p className="empty">{t('home.noChapters')}</p>}
        <div className="strip">
          {latest.data?.map(c => (
            <Link key={c.id} to={chapterLink(c)} className="strip-card">
              <Cover work={{ title: c.work_title, cover_url: c.cover_url, theme: c.theme }} />
              <b className="ellipsis">{c.work_title}</b>
              <small className="muted">{kindLabel[c.kind]} · {t('home.chShort', { n: c.position })}</small>
              <small className="muted">{timeAgo(c.published_at)}</small>
            </Link>
          ))}
        </div>
      </section>

      {!!popular.data?.length && (
        <section>
          <div className="row between"><h2 className="sec-h">{t('home.popular')}</h2><Link to="/lire" className="link">{t('common.seeAll')}</Link></div>
          {popular.data.map(w => <SeriesCard key={w.id} work={w} />)}
        </section>
      )}

      {!!drawings.data?.length && (
        <section>
          <div className="row between"><h2 className="sec-h">{t('home.drawings')}</h2><Link to="/hub" className="link">{t('nav.hub')}</Link></div>
          {/* Fil d'actualité vertical : une publication après l'autre, chaque dessin affiché entier */}
          <div className="feed">
            {drawings.data.map(p => <PostCard key={p.id} post={p} feed onDeleted={id => drawings.setData((drawings.data ?? []).filter(x => x.id !== id))} />)}
          </div>
        </section>
      )}
      {/* Bouton « + » flottant (accueil seulement) et marge qui l'empêche de masquer la fin de la page */}
      <PublishFab />
      <div className="fab-gap" aria-hidden="true" />
    </>
  )
}
