import { Link } from 'react-router-dom'
import { api, type LatestChapter } from '../api'
import { Cover } from '../components/WorkCard'
import Art from '../components/Art'
import { SeriesCard } from '../components/WorkCard'
import { kindLabel, timeAgo } from '../lib/format'
import { recentProgress } from '../lib/progress'
import { useLoad } from '../lib/useLoad'
import { useMe } from '../lib/me'
import { usePanels } from '../lib/panels'

const chapterLink = (c: LatestChapter) => `/serie/${c.work_id}/lire/${c.id}`

export default function Home() {
  const { me } = useMe()
  const { becomeAuthor } = usePanels()
  const latest = useLoad(() => api.latestChapters(10), [])
  const popular = useLoad(() => api.works({ group: 'series', sort: 'popular', limit: 4 }), [])
  const drawings = useLoad(() => api.posts({ sort: 'popular', limit: 6 }), [])
  const resume = recentProgress(8)

  return (
    <>
      <section className="hero">
        <img src="/logo.png" alt="" />
        <div>
          <h2>La plateforme des créateurs</h2>
          <p>Lis des mangas et des livres chapitre par chapitre, publie tes œuvres, partage tes dessins et apprends avec des tutos.</p>
          <Link to="/lire" className="btn sm">Commencer à lire</Link>
        </div>
      </section>

      {me && !me.is_author && (
        <button className="card choice cta" onClick={() => becomeAuthor()}>
          <span className="plus">✎</span>
          <div><b>Tu dessines ou tu écris ?</b><small className="muted block">Deviens auteur : publie tes mangas, dessins, livres ou poèmes.</small></div>
        </button>
      )}

      {resume.length > 0 && (
        <section>
          <h2 className="sec-h">Reprendre la lecture</h2>
          <div className="strip">
            {resume.map(p => (
              <Link key={p.workId} to={`/serie/${p.workId}/lire/${p.chapterId}`} className="strip-card">
                <Cover work={{ title: p.title, cover_url: p.cover, theme: undefined as never }} />
                <b className="ellipsis">{p.title}</b><small className="muted">Chapitre {p.position}</small>
              </Link>
            ))}
          </div>
        </section>
      )}

      <section>
        <div className="row between"><h2 className="sec-h">Nouveaux chapitres</h2><Link to="/lire" className="link">Tout voir</Link></div>
        {latest.data && !latest.data.length && <p className="empty">Aucun chapitre pour l’instant.</p>}
        <div className="strip">
          {latest.data?.map(c => (
            <Link key={c.id} to={chapterLink(c)} className="strip-card">
              <Cover work={{ title: c.work_title, cover_url: c.cover_url, theme: c.theme }} />
              <b className="ellipsis">{c.work_title}</b>
              <small className="muted">{kindLabel[c.kind]} · ch. {c.position}</small>
              <small className="muted">{timeAgo(c.published_at)}</small>
            </Link>
          ))}
        </div>
      </section>

      {!!popular.data?.length && (
        <section>
          <div className="row between"><h2 className="sec-h">Séries populaires</h2><Link to="/lire" className="link">Tout voir</Link></div>
          {popular.data.map(w => <SeriesCard key={w.id} work={w} />)}
        </section>
      )}

      {!!drawings.data?.length && (
        <section>
          <div className="row between"><h2 className="sec-h">Dessins du moment</h2><Link to="/hub" className="link">Hub</Link></div>
          <div className="grid3">
            {drawings.data.map(p => <Link key={p.id} to={`/publication/${p.id}`}><Art hue={285} src={p.image_url} ratio="115/139" round={10} /></Link>)}
          </div>
        </section>
      )}
    </>
  )
}
