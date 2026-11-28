import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { api } from '../api'
import TopBar from '../components/TopBar'
import { useLoad } from '../writing'

// /ecrits/:id/chapitre/nouveau  ou  /ecrits/chapitre/:cid/modifier
export default function ChapterEditor() {
  const { id, cid } = useParams()
  const nav = useNavigate()
  const meta = useLoad(() => api.meta(), [])
  const existing = useLoad(() => (cid ? api.chapter(cid) : Promise.resolve(null)), [cid])
  const [title, setTitle] = useState('')
  const [content, setContent] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  useEffect(() => { if (existing.data) { setTitle(existing.data.title); setContent(existing.data.content) } }, [existing.data])
  const workId = id ?? existing.data?.work_id
  const max = meta.data?.limits.chapter ?? 100000
  const save = async () => {
    setBusy(true); setErr('')
    try {
      if (cid) await api.updateChapter(cid, { title, content }); else await api.addChapter(id!, { title, content })
      nav(`/ecrits/${workId}`, { replace: true })
    } catch (e) { setErr((e as Error).message); setBusy(false) }
  }
  const remove = async () => {
    if (!cid || !confirm('Supprimer ce chapitre ?')) return
    try { await api.deleteChapter(cid); nav(`/ecrits/${workId}`, { replace: true }) } catch (e) { setErr((e as Error).message) }
  }
  return (
    <>
      <TopBar title={cid ? 'Modifier le chapitre' : 'Nouveau chapitre'} back right={<button className="btn" disabled={busy || !title.trim()} onClick={save}>{busy ? '…' : 'Enregistrer'}</button>} />
      <input className="field" placeholder="Titre du chapitre" maxLength={120} value={title} onChange={e => setTitle(e.target.value)} />
      <textarea className="area tall" placeholder="Écrivez votre chapitre ici…" maxLength={max} value={content} onChange={e => setContent(e.target.value)} />
      <small className="muted pad block">{content.length.toLocaleString('fr-FR')} / {max.toLocaleString('fr-FR')} caractères</small>
      {err && <p className="err">{err}</p>}
      {cid && <button className="btn ghost wide" onClick={remove}>Supprimer ce chapitre</button>}
    </>
  )
}
