import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { api } from '../api'
import PageHead from '../components/PageHead'
import Tabs from '../components/Tabs'
import { SeriesCard } from '../components/WorkCard'
import { useLoad } from '../lib/useLoad'

const KINDS: Record<string, string> = { Mangas: 'manga', Livres: 'book' }
const SORTS: Record<string, string> = { 'Mis à jour': 'updated', Populaires: 'popular', Récents: 'recent' }

/** Lire : les séries à chapitres, mangas et livres. « Ma bibliothèque » = les séries mises en favori. */
export default function Read() {
  const [sp, setSp] = useSearchParams()
  const tag = sp.get('tag') ?? undefined
  const [kind, setKind] = useState('Mangas')
  const [genre, setGenre] = useState('Tous')
  const [sort, setSort] = useState('Mis à jour')
  const [lib, setLib] = useState(false)
  const [q, setQ] = useState('')
  const [dq, setDq] = useState('')
  useEffect(() => { const t = setTimeout(() => setDq(q), 300); return () => clearTimeout(t) }, [q])
  const meta = useLoad(() => api.meta(), [])
  const list = useLoad(
    () => api.works({ kind: tag ? undefined : KINDS[kind], tag, group: 'series', genre: genre === 'Tous' ? undefined : genre, q: dq, sort: SORTS[sort], saved: lib ? '1' : undefined }),
    [kind, genre, dq, sort, lib, tag])
  const genres = kind === 'Mangas' ? meta.data?.mangaGenres : meta.data?.genres

  return (
    <>
      <PageHead title="Lire" right={<button className={'btn' + (lib ? '' : ' ghost')} onClick={() => setLib(!lib)}>{lib ? '★ Bibliothèque' : '☆ Bibliothèque'}</button>} />
      {tag && <div className="row" style={{ marginBottom: 8 }}><span className="tag">#{tag}</span><button className="link" onClick={() => setSp({})}>Effacer le filtre</button></div>}
      <label className="search"><input placeholder="Titre, auteur…" value={q} onChange={e => setQ(e.target.value)} /><span>⌕</span></label>
      <Tabs items={Object.keys(KINDS)} value={kind} onChange={v => { setKind(v); setGenre('Tous') }} />
      {genres && <Tabs items={['Tous', ...genres]} value={genre} onChange={setGenre} />}
      <Tabs items={Object.keys(SORTS)} value={sort} onChange={setSort} />
      {list.loading && !list.data && <p className="empty">Chargement…</p>}
      {list.error && <div className="empty"><p>{list.error}</p><button className="btn" onClick={list.reload}>Réessayer</button></div>}
      {list.data?.map(w => <SeriesCard key={w.id} work={w} />)}
      {list.data && !list.data.length && (
        <div className="empty big">
          <h2>{lib ? 'Ta bibliothèque est vide' : 'Rien ici pour l’instant'}</h2>
          <p>{lib ? 'Ajoute des séries avec le bouton « Bibliothèque » : tu seras prévenu de chaque nouveau chapitre.' : 'Les séries apparaissent dès que leur premier chapitre sort.'}</p>
          {lib && <Link to="/lire" className="btn" onClick={() => setLib(false)}>Découvrir</Link>}
        </div>
      )}
    </>
  )
}
