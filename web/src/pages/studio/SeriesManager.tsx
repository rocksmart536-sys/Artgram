import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { api } from '../../api'
import AuthorGate from '../../components/AuthorGate'
import PageHead from '../../components/PageHead'
import { Cover } from '../../components/WorkCard'
import { kindLabel, num, releaseLabel } from '../../lib/format'
import { useLoad } from '../../lib/useLoad'
import { useT } from '../../i18n'

/** Gestion d'une série : table des matières, ordre, état de chaque chapitre, statistiques. */
export default function SeriesManager() {
  const { t, tn } = useT()
  const { id } = useParams()
  const nav = useNavigate()
  const { data: w, setData, error, loading } = useLoad(() => api.work(id!), [id])
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)

  if (loading && !w) return <AuthorGate sector="any" title={t('sm.title')}><PageHead title={t('sm.title')} back /><p className="empty">{t('common.loading')}</p></AuthorGate>
  if (error || !w) return <AuthorGate sector="any" title={t('sm.title')}><PageHead title={t('sm.title')} back /><div className="empty big"><h2>{t('common.notFound')}</h2><p>{error}</p></div></AuthorGate>
  if (!w.is_mine) { nav(`/serie/${w.id}`, { replace: true }); return null }

  const manga = w.kind === 'manga'
  const published = w.chapters.filter(c => c.is_published)
  const scheduled = w.chapters.filter(c => !c.is_published && c.publish_at)
  const drafts = w.chapters.filter(c => !c.is_published && !c.publish_at)
  const views = published.reduce((n, c) => n + c.views, 0)
  const likes = published.reduce((n, c) => n + c.likes, 0)

  const move = async (i: number, d: -1 | 1) => {
    const j = i + d
    if (j < 0 || j >= w.chapters.length || busy) return
    const next = [...w.chapters]; [next[i], next[j]] = [next[j], next[i]]
    const before = w
    setData({ ...w, chapters: next.map((c, k) => ({ ...c, position: k + 1 })) }); setBusy(true); setErr('')
    try { await api.reorderChapters(w.id, next.map(c => c.id)) } catch (e) { setData(before); setErr((e as Error).message) } finally { setBusy(false) }
  }
  const remove = async (cid: number, name: string) => {
    if (!confirm(t('sm.confirmDelete', { t: name }))) return
    try { await api.deleteChapter(cid); setData({ ...w, chapters: w.chapters.filter(c => c.id !== cid).map((c, k) => ({ ...c, position: k + 1 })) }) } catch (e) { setErr((e as Error).message) }
  }

  return (
    <AuthorGate sector="any" title={t('sm.title')}>
      <PageHead title={t('sm.title')} back />
      <div className="mgr-head">
        <Cover work={w} />
        <div className="grow">
          <span className="chip">{kindLabel[w.kind]}</span>
          <h2>{w.title}</h2>
          <div className="row wrap" style={{ gap: 6 }}>
            <span className={'chip' + (w.is_published ? ' ok' : '')}>{w.is_published ? t('sm.visible') : t('common.draft')}</span>
            <span className="chip">{w.is_completed ? t('sm.completed') : t('series.ongoing')}</span>
            {w.mature && <span className="chip warn">18+</span>}
          </div>
        </div>
      </div>
      <div className="stats">
        <div><b>{published.length}</b><small>{t('sm.published')}</small></div>
        <div><b>{scheduled.length}</b><small>{t('sm.scheduled')}</small></div>
        <div><b>{drafts.length}</b><small>{t('sm.drafts')}</small></div>
        <div><b>{num(views)}</b><small>{t('series.reads')}</small></div>
        <div><b>{num(likes)}</b><small>{t('series.likes')}</small></div>
      </div>
      <div className="row wrap" style={{ margin: '4px 0 8px' }}>
        <Link to={`/studio/serie/${w.id}/chapitre/nouveau`} className="btn">{t('sm.newChapter')}</Link>
        <Link to={`/studio/serie/${w.id}/modifier`} className="btn dark">{t('sm.sheet')}</Link>
        <Link to={`/serie/${w.id}`} className="btn ghost">{t('sm.readerView')}</Link>
      </div>

      <h2 className="sec-h">{t('sm.toc')}</h2>
      {!w.chapters.length && <div className="empty"><p>{t('sm.noChapters')}</p></div>}
      {w.chapters.map((c, i) => (
        <div key={c.id} className="card toc">
          <div className="toc-order">
            <button className="icon" aria-label={t('sm.up')} disabled={i === 0 || busy} onClick={() => void move(i, -1)}>▲</button>
            <button className="icon" aria-label={t('sm.down')} disabled={i === w.chapters.length - 1 || busy} onClick={() => void move(i, 1)}>▼</button>
          </div>
          {manga ? (c.thumb_url ? <img className="chap-thumb" src={c.thumb_url} alt="" loading="lazy" /> : <div className="chap-thumb" />) : <span className="chap-n">{c.position}</span>}
          <Link to={`/studio/chapitre/${c.id}/modifier`} className="grow">
            <small className="muted">{t('home.chapter', { n: c.position })}</small>
            <b className="block ellipsis">{c.title}</b>
            <small className="muted">
              {c.is_published ? `👁 ${num(c.views)} · ♥ ${num(c.likes)}${manga ? ` · ${tn('sm.page', c.pages)}` : ` · ${t('series.words', { n: num(c.word_count) })}`}` : c.publish_at ? t('sm.releases', { when: releaseLabel(c.publish_at) }) : t('sm.notPublished')}
            </small>
          </Link>
          <div className="toc-side">
            <span className={'chip' + (c.is_published ? ' ok' : c.publish_at ? ' soon' : '')}>{c.is_published ? t('sm.chipPublished') : c.publish_at ? t('series.scheduled') : t('common.draft')}</span>
            <button className="link" onClick={() => void remove(c.id, c.title)}>{t('common.delete')}</button>
          </div>
        </div>
      ))}
      {err && <p className="err">{err}</p>}
    </AuthorGate>
  )
}
