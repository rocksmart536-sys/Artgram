import { useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { api } from '../../api'
import AuthorGate from '../../components/AuthorGate'
import ImageDrop from '../../components/ImageDrop'
import PageHead from '../../components/PageHead'
import Tabs from '../../components/Tabs'
import { mb } from '../../lib/format'
import { useLoad } from '../../lib/useLoad'

/** Nouveau tutoriel : vidéo envoyée (MP4/WebM) ou lien YouTube. Réservé aux auteurs. */
export default function NewTutorial() {
  const nav = useNavigate()
  const meta = useLoad(() => api.meta(), [])
  const [title, setTitle] = useState('')
  const [desc, setDesc] = useState('')
  const [cat, setCat] = useState<string | null>(null)
  const [source, setSource] = useState('Lien YouTube')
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
    try { const u = await api.upload(f, lim.videoMb); if (u.format !== 'video') throw new Error('Choisissez une vidéo MP4 ou WebM.'); setVideo({ id: u.id, name: u.name, size: u.size }) }
    catch (e) { setErr((e as Error).message) } finally { setBusy('') }
  }
  const ok = title.trim() && (source === 'Lien YouTube' ? link.trim() : video) && !busy
  const publish = async () => {
    setBusy('save'); setErr('')
    try {
      const r = await api.createTutorial({ title, description: desc, category: cat, thumb_file_id: thumb?.id ?? null, ...(source === 'Lien YouTube' ? { video_link: link.trim() } : { video_file_id: video!.id }) })
      nav(`/tuto/${r.id}`, { replace: true })
    } catch (e) { setErr((e as Error).message); setBusy('') }
  }
  return (
    <AuthorGate sector="any" title="Nouveau tuto">
      <PageHead title="Nouveau tuto" back right={<button className="btn" disabled={!ok} onClick={publish}>{busy === 'save' ? '…' : 'Publier'}</button>} />
      <p className="pad muted">Montre à ta communauté comment dessiner, colorier ou écrire.</p>
      <input className="field" placeholder="Titre (ex. Dessiner un visage de face)" maxLength={120} value={title} onChange={e => setTitle(e.target.value)} />
      <p className="pad"><b>Catégorie</b></p>
      <div className="tabs">{meta.data?.tutorialCategories.map(c => <button key={c} type="button" className={'tab' + (cat === c ? ' on' : '')} onClick={() => setCat(cat === c ? null : c)}>{c}</button>)}</div>
      <p className="pad"><b>Vidéo</b></p>
      <Tabs items={['Lien YouTube', 'Envoyer un fichier']} value={source} onChange={setSource} />
      {source === 'Lien YouTube' ? (
        <input className="field" placeholder="https://youtu.be/…" inputMode="url" value={link} onChange={e => setLink(e.target.value)} />
      ) : (
        <>
          {video && <div className="card row pad"><span className="chip">VIDÉO</span><div className="grow"><span className="ellipsis block">{video.name}</span><small className="muted">{mb(video.size)}</small></div><button type="button" className="icon" aria-label="Retirer" onClick={() => setVideo(null)}>✕</button></div>}
          {!video && <button type="button" className="btn dark wide" disabled={busy === 'video'} onClick={() => input.current?.click()}>{busy === 'video' ? 'Envoi en cours…' : `+ Choisir une vidéo (MP4 ou WebM, ${lim?.videoMb ?? 40} Mo max)`}</button>}
          <input ref={input} type="file" hidden accept="video/mp4,video/webm,.mp4,.webm,.mov,.m4v" onChange={e => { void pickVideo(e.target.files?.[0]); e.target.value = '' }} />
        </>
      )}
      <p className="pad"><b>Miniature</b> <small className="muted">(facultatif{source === 'Lien YouTube' ? ' : sinon celle de YouTube' : ''})</small></p>
      <ImageDrop value={thumb} onChange={setThumb} maxMb={lim?.imageMb ?? 10} label="Ajouter une miniature" short />
      <textarea className="area" placeholder="Description : matériel, étapes, conseils…" maxLength={lim?.tutorial ?? 3000} value={desc} onChange={e => setDesc(e.target.value)} />
      {err && <p className="err">{err}</p>}
    </AuthorGate>
  )
}
