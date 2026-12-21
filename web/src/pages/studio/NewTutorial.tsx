import { useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { api } from '../../api'
import AuthorGate from '../../components/AuthorGate'
import ImageDrop from '../../components/ImageDrop'
import PageHead from '../../components/PageHead'
import Tabs from '../../components/Tabs'
import { mb } from '../../lib/format'
import { useLoad } from '../../lib/useLoad'
import { useT } from '../../i18n'

/** Nouveau tutoriel : vidéo envoyée (MP4/WebM) ou lien YouTube. Réservé aux auteurs. */
export default function NewTutorial() {
  const { t } = useT()
  const nav = useNavigate()
  const meta = useLoad(() => api.meta(), [])
  const [title, setTitle] = useState('')
  const [desc, setDesc] = useState('')
  const [cat, setCat] = useState<string | null>(null)
  const [source, setSource] = useState('link')
  const [link, setLink] = useState('')
  const [video, setVideo] = useState<{ id: string; name: string; size: number } | null>(null)
  const [thumb, setThumb] = useState<{ id: string; url: string } | null>(null)
  const [busy, setBusy] = useState('')
  const [err, setErr] = useState('')
  const input = useRef<HTMLInputElement>(null)
  const lim = meta.data?.limits

  const pickVideo = async (f?: File) => {
    if (!f || !lim) return
    setBusy('video'); setErr('')
    try { const u = await api.upload(f, lim.videoMb); if (u.format !== 'video') throw new Error(t('nt.errFormat')); setVideo({ id: u.id, name: u.name, size: u.size }) }
    catch (e) { setErr((e as Error).message) } finally { setBusy('') }
  }
  const ok = title.trim() && (source === 'link' ? link.trim() : video) && !busy
  const publish = async () => {
    setBusy('save'); setErr('')
    try {
      const r = await api.createTutorial({ title, description: desc, category: cat, thumb_file_id: thumb?.id ?? null, ...(source === 'link' ? { video_link: link.trim() } : { video_file_id: video!.id }) })
      nav(`/tuto/${r.id}`, { replace: true })
    } catch (e) { setErr((e as Error).message); setBusy('') }
  }
  return (
    <AuthorGate sector="any" title={t('nt.title')}>
      <PageHead title={t('nt.title')} back right={<button className="btn" disabled={!ok} onClick={publish}>{busy === 'save' ? '…' : t('common.publish')}</button>} />
      <p className="pad muted">{t('nt.lead')}</p>
      <input className="field" placeholder={t('nt.titlePh')} maxLength={120} value={title} onChange={e => setTitle(e.target.value)} />
      <p className="pad"><b>{t('np.category')}</b></p>
      <div className="tabs">{meta.data?.tutorialCategories.map(c => <button key={c} type="button" className={'tab' + (cat === c ? ' on' : '')} onClick={() => setCat(cat === c ? null : c)}>{c}</button>)}</div>
      <p className="pad"><b>{t('nt.video')}</b></p>
      <Tabs items={['link', 'file']} value={source} label={v => (v === 'link' ? t('nt.link') : t('nt.file'))} onChange={setSource} />
      {source === 'link' ? (
        <input className="field" placeholder="https://youtu.be/…" inputMode="url" value={link} onChange={e => setLink(e.target.value)} />
      ) : (
        <>
          {video && <div className="card row pad"><span className="chip">{t('nt.badge')}</span><div className="grow"><span className="ellipsis block">{video.name}</span><small className="muted">{mb(video.size)}</small></div><button type="button" className="icon" aria-label={t('nt.remove')} onClick={() => setVideo(null)}>✕</button></div>}
          {!video && <button type="button" className="btn dark wide" disabled={busy === 'video'} onClick={() => input.current?.click()}>{busy === 'video' ? t('nt.uploading') : t('nt.choose', { mb: lim?.videoMb ?? 40 })}</button>}
          <input ref={input} type="file" hidden accept="video/mp4,video/webm,.mp4,.webm,.mov,.m4v" onChange={e => { void pickVideo(e.target.files?.[0]); e.target.value = '' }} />
        </>
      )}
      <p className="pad"><b>{t('nt.thumb')}</b> <small className="muted">{source === 'link' ? t('nt.thumbOptYt') : t('nt.thumbOpt')}</small></p>
      <ImageDrop value={thumb} onChange={setThumb} maxMb={lim?.imageMb ?? 10} label={t('nt.addThumb')} short />
      <textarea className="area" placeholder={t('nt.descPh')} maxLength={lim?.tutorial ?? 3000} value={desc} onChange={e => setDesc(e.target.value)} />
      {err && <p className="err">{err}</p>}
    </AuthorGate>
  )
}
