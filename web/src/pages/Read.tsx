import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { api } from '../api'
import PageHead from '../components/PageHead'
import Tabs from '../components/Tabs'
import { SeriesCard } from '../components/WorkCard'
import { useT, type Key } from '../i18n'
import { useLoad } from '../lib/useLoad'

const KINDS = ['manga', 'book'] as const
const SORTS = ['updated', 'popular', 'recent'] as const
const ALL = '__all__'
const KIND_LABEL: Record<(typeof KINDS)[number], Key> = { manga: 'read.mangas', book: 'read.books' }
const SORT_LABEL: Record<(typeof SORTS)[number], Key> = { updated: 'read.sortUpdated', popular: 'read.sortPopular', recent: 'read.sortRecent' }

/** Lire : les séries à chapitres, mangas et livres. « Ma bibliothèque » = les séries mises en favori. */
export default function Read() {
  const { t } = useT()
  const [sp, setSp] = useSearchParams()
  const tag = sp.get('tag') ?? undefined
  const [kind, setKind] = useState<(typeof KINDS)[number]>('manga')
  const [genre, setGenre] = useState(ALL)
  const [sort, setSort] = useState<(typeof SORTS)[number]>('updated')
  const [lib, setLib] = useState(false)
  const [q, setQ] = useState('')
  const [dq, setDq] = useState('')
  useEffect(() => { const id = setTimeout(() => setDq(q), 300); return () => clearTimeout(id) }, [q])
  const meta = useLoad(() => api.meta(), [])
  const list = useLoad(
    () => api.works({ kind: tag ? undefined : kind, tag, group: 'series', genre: genre === ALL ? undefined : genre, q: dq, sort, saved: lib ? '1' : undefined }),
    [kind, genre, dq, sort, lib, tag])
  const genres = kind === 'manga' ? meta.data?.mangaGenres : meta.data?.genres

  return (
    <>
      <PageHead title={t('read.title')} right={<button className={'btn' + (lib ? '' : ' ghost')} onClick={() => setLib(!lib)}>{lib ? '★ ' : '☆ '}{t('read.library')}</button>} />
      {tag && <div className="row" style={{ marginBottom: 8 }}><span className="tag">#{tag}</span><button className="link" onClick={() => setSp({})}>{t('read.clearFilter')}</button></div>}
      <label className="search"><input placeholder={t('read.search')} value={q} onChange={e => setQ(e.target.value)} /><span>⌕</span></label>
      <Tabs items={[...KINDS]} value={kind} label={v => t(KIND_LABEL[v as (typeof KINDS)[number]])} onChange={v => { setKind(v as (typeof KINDS)[number]); setGenre(ALL) }} />
      {genres && <Tabs items={[ALL, ...genres]} value={genre} label={v => (v === ALL ? t('common.all') : v)} onChange={setGenre} />}
      <Tabs items={[...SORTS]} value={sort} label={v => t(SORT_LABEL[v as (typeof SORTS)[number]])} onChange={v => setSort(v as (typeof SORTS)[number])} />
      {list.loading && !list.data && <p className="empty">{t('common.loading')}</p>}
      {list.error && <div className="empty"><p>{list.error}</p><button className="btn" onClick={list.reload}>{t('common.retry')}</button></div>}
      {list.data?.map(w => <SeriesCard key={w.id} work={w} />)}
      {list.data && !list.data.length && (
        <div className="empty big">
          <h2>{lib ? t('read.emptyLibTitle') : t('read.emptyTitle')}</h2>
          <p>{lib ? t('read.emptyLibText') : t('read.emptyText')}</p>
          {lib && <Link to="/lire" className="btn" onClick={() => setLib(false)}>{t('read.discover')}</Link>}
        </div>
      )}
    </>
  )
}
