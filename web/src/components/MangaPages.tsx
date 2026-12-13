import { useEffect, useState, type ReactNode } from 'react'

type Props = { pages: string[]; mode: 'scroll' | 'paged'; fit?: 'fit' | 'full'; end?: ReactNode }

/** Les pages d'un chapitre de manga, telles que le lecteur les voit : défilement vertical ou page par page. */
export default function MangaPages({ pages, mode, fit = 'fit', end }: Props) {
  const [i, setI] = useState(0)
  useEffect(() => setI(0), [pages.length, mode])
  useEffect(() => {
    if (mode !== 'paged') return
    const onKey = (e: KeyboardEvent) => { if (e.key === 'ArrowRight') setI(n => Math.min(n + 1, pages.length)); if (e.key === 'ArrowLeft') setI(n => Math.max(n - 1, 0)) }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [mode, pages.length])

  if (!pages.length) return <p className="empty">Ce chapitre n’a pas encore de page.</p>

  if (mode === 'scroll') {
    return (
      <>
        <div className={'pages' + (fit === 'full' ? ' full' : '')}>
          {pages.map((src, k) => <img key={src} src={src} alt={`Page ${k + 1}`} loading={k < 2 ? 'eager' : 'lazy'} decoding="async" />)}
        </div>
        {end}
      </>
    )
  }

  const atEnd = i >= pages.length
  const go = (d: number) => { setI(n => Math.max(0, Math.min(pages.length, n + d))); window.scrollTo({ top: 0 }) }
  return (
    <div className="paged">
      {atEnd ? <div className="paged-end">{end}<button className="btn ghost" onClick={() => setI(0)}>Relire depuis le début</button></div> : (
        <div className="paged-stage">
          <img src={pages[i]} alt={`Page ${i + 1}`} className={fit === 'full' ? 'full' : ''} />
          <button className="zone zone-l" aria-label="Page précédente" onClick={() => go(-1)} disabled={i === 0} />
          <button className="zone zone-r" aria-label="Page suivante" onClick={() => go(1)} />
          {pages[i + 1] && <link rel="preload" as="image" href={pages[i + 1]} />}
        </div>
      )}
      <div className="paged-bar">
        <button className="icon" aria-label="Précédente" onClick={() => go(-1)} disabled={i === 0}>‹</button>
        <input type="range" min={0} max={pages.length} value={i} aria-label="Page" onChange={e => setI(Number(e.target.value))} />
        <span>{atEnd ? 'Fin' : `${i + 1} / ${pages.length}`}</span>
        <button className="icon" aria-label="Suivante" onClick={() => go(1)} disabled={atEnd}>›</button>
      </div>
    </div>
  )
}
