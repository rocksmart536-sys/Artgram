import { useEffect, useRef, useState } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { api, Kind, Theme, Uploaded } from '../api'
import ThemePicker from '../components/ThemePicker'
import TopBar from '../components/TopBar'
import { kindLabel, mb, useLoad } from '../writing'

type FileItem = { id: string; name: string; size: number; format: string; label: string }

// Création : /ecrits/nouveau?type=poem|text|book   —   Modification : /ecrits/:id/modifier
export default function NewWork() {
  const { id } = useParams()
  const edit = !!id
  const [sp] = useSearchParams()
  const nav = useNavigate()
  const meta = useLoad(() => api.meta(), [])
  const existing = useLoad(() => (id ? api.work(id) : Promise.resolve(null)), [id])

  const [kind, setKind] = useState<Kind>((['poem', 'text', 'book'] as Kind[]).find(k => k === sp.get('type')) ?? 'poem')
  const [title, setTitle] = useState('')
  const [content, setContent] = useState('')
  const [synopsis, setSynopsis] = useState('')
  const [genre, setGenre] = useState<string | null>(null)
  const [theme, setTheme] = useState<Theme | null>(null)
  const [cover, setCover] = useState<{ id: string; url: string } | null>(null)
  const [files, setFiles] = useState<FileItem[]>([])
  const [published, setPublished] = useState(true)
  const [completed, setCompleted] = useState(false)
  const [busy, setBusy] = useState('')
  const [err, setErr] = useState('')
  const fileInput = useRef<HTMLInputElement>(null)

  // thème par défaut = premier preset
  useEffect(() => { if (meta.data && !theme && !id) { const { key, label, ...t } = meta.data.presets[0]; setTheme({ ...t, preset: key }) } }, [meta.data, theme, id])
  // pré-remplissage en modification
  useEffect(() => {
    const w = existing.data
    if (!w) return
    setKind(w.kind); setTitle(w.title); setContent(w.content); setSynopsis(w.synopsis); setGenre(w.genre); setTheme(w.theme)
    setCover(w.cover_url ? { id: w.cover_url.split('/').pop()!, url: w.cover_url } : null)
    setFiles(w.files.map(f => ({ id: f.id, name: f.name, size: f.size, format: f.format, label: f.label })))
    setPublished(w.is_published); setCompleted(w.is_completed)
  }, [existing.data])

  if (!meta.data || !theme || (edit && !existing.data)) {
    return <><TopBar title={edit ? 'Modifier' : 'Écrire'} back />{meta.error || existing.error ? <p className="empty">{meta.error ?? existing.error}</p> : <p className="empty">Chargement…</p>}</>
  }
  const lim = meta.data.limits
  const maxText = kind === 'poem' ? lim.poem : lim.text
  const isBook = kind === 'book'
  const ready = title.trim() && (isBook || content.trim())

  const upload = async (file: File | undefined, max: number, then: (u: Uploaded) => void, label: string) => {
    if (!file) return
    setBusy(label); setErr('')
    try { then(await api.upload(file, max)) } catch (e) { setErr((e as Error).message) } finally { setBusy('') }
  }

  const submit = async () => {
    setBusy('save'); setErr('')
    try {
      const body = {
        title, genre, theme, is_published: published, is_completed: completed, cover_file_id: cover?.id ?? null,
        ...(isBook ? { synopsis, files: files.map(f => ({ file_id: f.id, label: f.label })) } : { content, synopsis: '' }),
      }
      const res = edit ? (await api.updateWork(id!, body), { id }) : await api.createWork({ kind, ...body })
      nav(`/ecrits/${res.id}`, { replace: true })
    } catch (e) { setErr((e as Error).message); setBusy('') }
  }

  return (
    <>
      <TopBar title={edit ? 'Modifier' : 'Écrire'} back right={<button className="btn" disabled={!ready || !!busy} onClick={submit}>{busy === 'save' ? '…' : edit ? 'Enregistrer' : published ? 'Publier' : 'Enregistrer'}</button>} />

      {!edit && (
        <div className="tabs">
          {meta.data.kinds.map(k => <button key={k} type="button" className={'tab' + (kind === k ? ' on' : '')} onClick={() => setKind(k)}>{kindLabel[k]}</button>)}
        </div>
      )}

      <input className="field" placeholder={isBook ? 'Titre du livre' : 'Titre'} maxLength={lim.title} value={title} onChange={e => setTitle(e.target.value)} />

      <p className="pad"><b>Genre</b></p>
      <div className="tabs">
        {meta.data.genres.map(g => <button key={g} type="button" className={'tab' + (genre === g ? ' on' : '')} onClick={() => setGenre(genre === g ? null : g)}>{g}</button>)}
      </div>

      {isBook ? (
        <>
          <p className="pad"><b>Couverture</b></p>
          <label className="drop cover-drop">
            {cover ? <img src={cover.url} alt="Couverture" /> : <><span className="plus">🖼</span><b>{busy === 'cover' ? 'Envoi…' : 'Ajouter une couverture'}</b><small className="muted">JPG, PNG, WebP · max {lim.imageMb} Mo</small></>}
            <input type="file" accept="image/jpeg,image/png,image/webp,image/gif" hidden onChange={e => { upload(e.target.files?.[0], lim.imageMb, u => setCover({ id: u.id, url: u.url }), 'cover'); e.target.value = '' }} />
          </label>
          {cover && <button type="button" className="link pad" onClick={() => setCover(null)}>Retirer la couverture</button>}

          <textarea className="area" placeholder="Synopsis : de quoi parle votre livre ?" maxLength={lim.synopsis} value={synopsis} onChange={e => setSynopsis(e.target.value)} />

          <p className="pad"><b>Fichiers du livre</b> <small className="muted">PDF, EPUB, DOCX ou TXT · max {lim.docMb} Mo chacun</small></p>
          {files.map(f => (
            <div key={f.id} className="card row pad">
              <span className="chip">{f.format.toUpperCase()}</span>
              <div className="grow"><span className="ellipsis block">{f.name}</span><small className="muted">{mb(f.size)}</small></div>
              <button type="button" className="icon" aria-label="Retirer" onClick={() => setFiles(fs => fs.filter(x => x.id !== f.id))}>✕</button>
            </div>
          ))}
          {files.length < lim.files && (
            <>
              <button type="button" className="btn dark wide" disabled={busy === 'file'} onClick={() => fileInput.current?.click()}>{busy === 'file' ? 'Envoi en cours…' : '+ Ajouter un fichier (PDF, EPUB…)'}</button>
              <input ref={fileInput} type="file" hidden accept=".pdf,.epub,.docx,.txt,application/pdf,application/epub+zip,text/plain"
                onChange={e => { upload(e.target.files?.[0], lim.docMb, u => setFiles(fs => [...fs, { id: u.id, name: u.name, size: u.size, format: u.format, label: '' }]), 'file'); e.target.value = '' }} />
            </>
          )}
          <p className="muted pad">Vous pourrez aussi écrire votre livre chapitre par chapitre après sa création, comme sur Wattpad.</p>
          <div className="row between pad"><span>Livre terminé</span><button type="button" className={'switch' + (completed ? ' on' : '')} onClick={() => setCompleted(!completed)} aria-label="Terminé" /></div>
        </>
      ) : (
        <>
          <textarea className="area tall" placeholder={kind === 'poem' ? 'Écrivez votre poème…' : 'Écrivez votre texte…'} maxLength={maxText} value={content} onChange={e => setContent(e.target.value)} />
          <small className="muted pad block">{content.length.toLocaleString('fr-FR')} / {maxText.toLocaleString('fr-FR')} caractères</small>
          <p className="pad"><b>Image d’illustration</b> <small className="muted">(facultatif)</small></p>
          <label className="drop cover-drop short">
            {cover ? <img src={cover.url} alt="Illustration" /> : <><span className="plus">🖼</span><b>{busy === 'cover' ? 'Envoi…' : 'Ajouter une image'}</b></>}
            <input type="file" accept="image/jpeg,image/png,image/webp,image/gif" hidden onChange={e => { upload(e.target.files?.[0], lim.imageMb, u => setCover({ id: u.id, url: u.url }), 'cover'); e.target.value = '' }} />
          </label>
          {cover && <button type="button" className="link pad" onClick={() => setCover(null)}>Retirer l’image</button>}
        </>
      )}

      <ThemePicker meta={meta.data} value={theme} onChange={setTheme} title={title} sample={isBook ? synopsis : content} />

      <div className="row between pad"><span>{published ? 'Publié sur le fil public' : 'Brouillon (visible par vous seul)'}</span><button type="button" className={'switch' + (published ? ' on' : '')} onClick={() => setPublished(!published)} aria-label="Publier" /></div>
      {err && <p className="err">{err}</p>}
    </>
  )
}
