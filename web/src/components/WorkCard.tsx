import { Link } from 'react-router-dom'
import type { CSSProperties } from 'react'
import type { Work } from '../api'
import { kindLabel, themeStyle } from '../writing'

export function Cover({ work, className = '' }: { work: Pick<Work, 'title' | 'cover_url' | 'theme'>; className?: string }) {
  if (work.cover_url) return <img className={'cover ' + className} src={work.cover_url} alt="" loading="lazy" />
  return <div className={'cover cover-ph ' + className} style={themeStyle(work.theme)}><span>{work.title}</span></div>
}

export default function WorkCard({ work }: { work: Work }) {
  const meta = (
    <small className="muted block">
      {work.author_name} · ♥ {work.likes} · 💬 {work.comments}
    </small>
  )
  if (work.kind === 'book') {
    return (
      <Link to={`/ecrits/${work.id}`} className="card wcard book">
        <Cover work={work} />
        <div className="grow wbody">
          <div className="row wchips">
            <span className="chip">Livre</span>
            {work.genre && <span className="chip">{work.genre}</span>}
            {work.is_completed && <span className="chip ok">Terminé</span>}
            {!work.is_published && <span className="chip">Brouillon</span>}
          </div>
          <b className="wtitle">{work.title}</b>
          <p className="wexcerpt muted">{work.excerpt || 'Pas de synopsis.'}</p>
          {meta}
          <small className="muted">{work.chapters_count} chapitre{work.chapters_count > 1 ? 's' : ''} · {work.views} lecture{work.views > 1 ? 's' : ''}</small>
        </div>
      </Link>
    )
  }
  return (
    <Link to={`/ecrits/${work.id}`} className="card wcard poem" style={themeStyle(work.theme) as CSSProperties}>
      <div className="row wchips">
        <span className="chip chip-t">{kindLabel[work.kind]}</span>
        {work.genre && <span className="chip chip-t">{work.genre}</span>}
        {!work.is_published && <span className="chip chip-t">Brouillon</span>}
      </div>
      <b className="wtitle" style={{ color: work.theme?.accent }}>{work.title}</b>
      <p className="wpoem">{work.excerpt}</p>
      <small style={{ opacity: 0.8 }}>{work.author_name} · ♥ {work.likes} · 💬 {work.comments}</small>
    </Link>
  )
}
