import { Link } from 'react-router-dom'
import { api, type Sector } from '../../api'
import AuthorGate from '../../components/AuthorGate'
import PageHead from '../../components/PageHead'
import { SeriesCard } from '../../components/WorkCard'
import { num } from '../../lib/format'
import { useLoad } from '../../lib/useLoad'
import { useMe } from '../../lib/me'
import { usePanels } from '../../lib/panels'

type Action = { to: string; icon: string; title: string; hint: string }
const DRAWING: Action[] = [
  { to: '/studio/serie/nouvelle?type=manga', icon: '📚', title: 'Un manga', hint: 'Une série avec couverture, publiée chapitre par chapitre' },
  { to: '/studio/dessin', icon: '🎨', title: 'Un dessin ou un croquis', hint: 'Une image que les lecteurs peuvent aimer (Hub)' },
]
const WRITING: Action[] = [
  { to: '/studio/serie/nouvelle?type=book', icon: '📖', title: 'Un livre', hint: 'Des chapitres, façon Wattpad : les lecteurs sont prévenus' },
  { to: '/studio/ecrit', icon: '✒', title: 'Un poème ou un texte', hint: 'Une pièce unique avec tes couleurs et ta police (Hub)' },
]

/** Le studio : tout ce qu'un auteur publie, et ce qu'il peut créer dans ses secteurs. */
export default function Studio() {
  const { me, can } = useMe()
  const { becomeAuthor } = usePanels()
  const stats = useLoad(() => (me ? api.artist(me.id) : Promise.resolve(null)), [me?.id])
  const series = useLoad(() => api.works({ group: 'series', user: 'me' }), [])
  const a = stats.data

  const block = (sector: Sector, title: string, actions: Action[]) => (
    <section>
      <h2 className="sec-h">{title}</h2>
      {can(sector)
        ? actions.map(x => <Link key={x.to} to={x.to} className="card choice"><span className="plus">{x.icon}</span><div><b>{x.title}</b><small className="muted block">{x.hint}</small></div></Link>)
        : <button className="card choice locked" onClick={() => becomeAuthor([sector])}><span className="plus">＋</span><div><b>Activer ce secteur</b><small className="muted block">{sector === 'drawing' ? 'Pour publier des dessins et des mangas' : 'Pour publier des livres et des poèmes'}</small></div></button>}
    </section>
  )

  return (
    <AuthorGate sector="any" title="Mon studio">
      <PageHead title="Mon studio" back />
      {a && (
        <div className="stats">
          <div><b>{num(a.series_count)}</b><small>Séries</small></div>
          <div><b>{num(a.posts_count + a.oneshots_count)}</b><small>Dessins et écrits</small></div>
          <div><b>{num(a.tutorials_count)}</b><small>Tutos</small></div>
          <div><b>{num(a.followers)}</b><small>Abonnés</small></div>
        </div>
      )}
      {block('drawing', 'Dessin et manga', DRAWING)}
      {block('writing', 'Livres et poèmes', WRITING)}
      <section>
        <h2 className="sec-h">Tutoriels</h2>
        <Link to="/studio/tuto" className="card choice"><span className="plus">🎓</span><div><b>Un tuto vidéo</b><small className="muted block">Montre comment dessiner, colorier, écrire…</small></div></Link>
      </section>
      <section>
        <h2 className="sec-h">Mes séries</h2>
        {series.data?.map(w => (
          <div key={w.id}>
            <SeriesCard work={w} studio />
            <div className="row pad wrap" style={{ marginTop: -8 }}>
              <Link to={`/studio/serie/${w.id}/chapitre/nouveau`} className="btn">+ Chapitre</Link>
              <Link to={`/studio/serie/${w.id}/modifier`} className="btn dark">Modifier</Link>
            </div>
          </div>
        ))}
        {series.data && !series.data.length && <p className="empty">Tu n’as pas encore de série. Crée un manga ou un livre ci-dessus.</p>}
      </section>
    </AuthorGate>
  )
}
