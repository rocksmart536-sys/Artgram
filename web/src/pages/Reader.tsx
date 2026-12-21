import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { api } from '../api'
import MangaPages from '../components/MangaPages'
import { RichText } from '../lib/richtext'
import { saveProgress } from '../lib/progress'
import { useSettings } from '../lib/settings'
import { themeStyle } from '../lib/theme'
import { useLoad } from '../lib/useLoad'
import { num } from '../lib/format'
import { useT } from '../i18n'
import Translatable from '../components/Translatable'

/** Lecteur de chapitre : pages de manga en défilement vertical, ou texte d'un livre avec le thème de l'auteur. */
export default function Reader() {
  const { t } = useT()
  const { id, cid } = useParams()
  const nav = useNavigate()
  const [s, set] = useSettings()
  const { data: ch, setData, error, loading } = useLoad(() => api.chapter(cid!), [cid])
  const [work, setWork] = useState<{ cover: string | null } | null>(null)
  const top = useRef<HTMLDivElement>(null)
  useEffect(() => { window.scrollTo(0, 0) }, [cid])
  useEffect(() => {
    if (!ch) return
    saveProgress({ workId: ch.work.id, chapterId: ch.id, position: ch.position, title: ch.work.title, kind: ch.work.kind, cover: work?.cover ?? null })
  }, [ch, work])
  useEffect(() => { if (ch && !work) api.work(ch.work.id).then(w => setWork({ cover: w.cover_url })).catch(() => setWork({ cover: null })) }, [ch, work])

  if (loading && !ch) return <p className="empty">{t('common.loading')}</p>
  if (error || !ch) return <div className="empty big"><h2>{t('reader.notFound')}</h2><p>{error}</p><Link className="btn" to={`/serie/${id}`}>{t('reader.toSeries')}</Link></div>

  const manga = ch.work.kind === 'manga'
  const like = () => api.likeChapter(ch.id).then(r => setData({ ...ch, liked: r.liked, likes: r.count })).catch(() => {})
  const bar = (
    <header className="reader-bar">
      <button className="icon" aria-label={t('common.back')} onClick={() => nav(`/serie/${ch.work.id}`)}>‹</button>
      <small className="grow ellipsis">{ch.work.title} · {t('home.chShort', { n: ch.position })}</small>
      {!manga && <><button className="icon" aria-label={t('reader.smaller')} onClick={() => set({ readerSize: Math.max(14, s.readerSize - 2) })}>A−</button>
        <button className="icon" aria-label={t('reader.larger')} onClick={() => set({ readerSize: Math.min(30, s.readerSize + 2) })}>A+</button></>}
    </header>
  )
  const finish = (
    <>
      {ch.author_note && <p className="author-note"><b>{t('reader.authorNote')}</b><br />{ch.author_note}</p>}
      <div className="row between reader-like">
        <button className={'btn' + (ch.liked ? '' : ' dark')} onClick={like}>{ch.liked ? t('reader.liked') : t('reader.like')} · {num(ch.likes)}</button>
        <small style={{ opacity: .7 }}>👁 {num(ch.views)}</small>
      </div>
      <nav className="reader-nav">
        {ch.prev_id ? <Link className="btn ghost" to={`/serie/${ch.work.id}/lire/${ch.prev_id}`}>{t('reader.prev')}</Link> : <span />}
        {ch.next_id ? <Link className="btn" to={`/serie/${ch.work.id}/lire/${ch.next_id}`}>{t('reader.next')}</Link> : <Link className="btn" to={`/serie/${ch.work.id}`}>{t('reader.end')}</Link>}
      </nav>
      {!ch.next_id && <p className="muted reader-end">{t('reader.noNext')}</p>}
    </>
  )

  if (manga) {
    return (
      <div className="reader manga" ref={top}>
        {bar}
        <h2 className="manga-title">{ch.title}</h2>
        {!ch.is_published && <p className="chip warn" style={{ margin: '0 16px 8px' }}>{t('reader.draftNote')}</p>}
        <MangaPages pages={ch.pages} mode={s.mangaMode} fit={s.mangaFit} end={<div className="manga-end">{finish}</div>} />
      </div>
    )
  }
  return (
    <div className="reader" style={themeStyle(ch.work.theme)}>
      {bar}
      <small style={{ opacity: 0.7 }}>{t('home.chapter', { n: ch.position })}</small>
      <h2 style={{ color: ch.work.theme.accent }}>{ch.title}</h2>
      {ch.content ? <Translatable id={`chapter-${ch.id}`} text={ch.content}>{shown => <RichText text={shown} fontSize={s.readerSize} />}</Translatable> : <p>{t('reader.empty')}</p>}
      {finish}
    </div>
  )
}
