import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { api } from '../../api'
import Tabs from '../../components/Tabs'
import PageHead from '../../components/PageHead'
import AuthorGate from '../../components/AuthorGate'
import { useLoad } from '../../lib/useLoad'

const MAX_MB = 10
const FALLBACK_CATS = ['Illustration', 'Croquis', 'Manga', 'Digital', 'Tradi', 'Graffiti', 'Colorisation']
// Ratio d'affichage lu sur l'image, borné pour garder un fil homogène
function ratioOf(img: HTMLImageElement) {
  const r = Math.min(1.8, Math.max(0.6, img.naturalWidth / img.naturalHeight || 1))
  return `${Math.round(r * 1000)}/1000`
}

export default function NewPost() {
  const nav = useNavigate()
  const [file, setFile] = useState<File | null>(null)
  const [preview, setPreview] = useState<string | null>(null)
  const [ratio, setRatio] = useState('1/1')
  const [title, setTitle] = useState('')
  const [cap, setCap] = useState('')
  const meta = useLoad(() => api.meta(), [])
  const cats = meta.data?.postCategories ?? FALLBACK_CATS
  const [cat, setCat] = useState('Croquis')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const pick = (f?: File) => {
    if (!f) return
    if (!f.type.startsWith('image/')) { setErr('Choisissez une image.'); return }
    setErr('')
    if (preview) URL.revokeObjectURL(preview)
    const url = URL.createObjectURL(f)
    const img = new Image()
    img.onload = () => setRatio(ratioOf(img))
    img.src = url
    setFile(f); setPreview(url)
  }
  const publish = async () => {
    if (!file || !title.trim() || busy) return
    setBusy(true); setErr('')
    try {
      const up = await api.upload(file, MAX_MB)
      const p = await api.createPost({ title: title.trim(), caption: cap.trim(), category: cat, ratio, image_file_id: up.id })
      nav(`/publication/${p.id}`, { replace: true })
    } catch (e) { setErr((e as Error).message); setBusy(false) }
  }
  return (
    <AuthorGate sector="drawing" title="Nouveau dessin">
      <PageHead title="Nouveau dessin" back right={<button className="btn" disabled={!file || !title.trim() || busy} onClick={publish}>{busy ? 'Envoi…' : 'Publier'}</button>} />
      <label className="drop">
        {preview ? <img src={preview} alt="Aperçu" /> : <><span className="plus">🖼</span><b>Ajouter une image</b><small className="muted">PNG, JPG ou WebP · {MAX_MB} Mo max</small></>}
        <input type="file" accept="image/png,image/jpeg,image/webp,image/gif" hidden onChange={e => pick(e.target.files?.[0])} />
      </label>
      <input className="field" placeholder="Titre" maxLength={120} value={title} onChange={e => setTitle(e.target.value)} />
      <input className="field" placeholder="Ajoutez une légende" maxLength={2000} value={cap} onChange={e => setCap(e.target.value)} />
      <p className="pad"><b>Catégorie</b></p>
      <Tabs items={cats} value={cat} onChange={setCat} />
      {err && <p className="err">{err}</p>}
    </AuthorGate>
  )
}
