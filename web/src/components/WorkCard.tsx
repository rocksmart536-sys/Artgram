import { Link } from 'react-router-dom'
import type { CSSProperties } from 'react'
import type { Work } from '../api'
import { isSeries, kindLabel, num } from '../lib/format'
import { themeStyle } from '../lib/theme'
import { useT } from '../i18n'

export function Cover({ work, className = '' }: { work: Pick<Work, 'title' | 'cover_url' | 'theme'>; className?: string }) {
  if (work.cover_url) return <img className={'cover ' + className} src={work.cover_url} alt="" loading="lazy" />
  return <div className={'cover cover-ph ' + className} style={themeStyle(work.theme)}><span>{work.title}</span></div>
}

/** Carte d'une série (manga ou livre) : couverture, chapitres, lectures, likes. */
export function SeriesCard({ work, studio = false }: { work: Work; studio?: boolean }) {
  const { t, tn } = useT()
  return (
    <Link to={`/serie/${work.id}`} className="card wcard book">
      <Cover work={work} />
      <div className="grow wbody">
        <div className="row wchips">
          <span className="chip">{kindLabel[work.kind]}</span>
          {work.genre && <span className="chip">{work.genre}</span>}
          {work.is_completed && <span className="chip ok">{t('series.completed')}</span>}
          {work.mature && <span className="chip warn">18+</span>}
          {!work.is_published && <span className="chip">{t('common.draft')}</span>}
        </div>
        <b className="wtitle">{work.title}</b>
        <p className="wexcerpt muted">{work.excerpt || t('wc.noSynopsis')}</p>
        <small className="muted block">{work.author_name}</small>
        <small className="muted">
          {tn('series.chapterCount', work.chapters_count)} · 👁 {num(work.reads)} · ♥ {num(work.likes)}
          {studio && work.chapters_count === 0 && t('wc.noChapter')}
        </small>
      </div>
    </Link>
  )
}

/** Carte d'un poème ou d'un texte (page Hub), dans les couleurs choisies par l'auteur. */
export function OneShotCard({ work }: { work: Work }) {
  const { t } = useT()
  return (
    <Link to={`/ecrit/${work.id}`} className="card wcard poem" style={themeStyle(work.theme) as CSSProperties}>
      <div className="row wchips">
        <span className="chip chip-t">{kindLabel[work.kind]}</span>
        {work.genre && <span className="chip chip-t">{work.genre}</span>}
        {!work.is_published && <span className="chip chip-t">{t('common.draft')}</span>}
      </div>
      <b className="wtitle" style={{ color: work.theme?.accent }}>{work.title}</b>
      <p className="wpoem">{work.excerpt}</p>
      <small style={{ opacity: 0.8 }}>{work.author_name} · ♥ {num(work.likes)} · 💬 {work.comments}</small>
    </Link>
  )
}

export const WorkCard = ({ work }: { work: Work }) => (isSeries(work.kind) ? <SeriesCard work={work} /> : <OneShotCard work={work} />)
