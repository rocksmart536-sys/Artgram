import { useEffect, useRef, useState } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { api, type Theme, type Uploaded } from '../../api'
import AuthorGate from '../../components/AuthorGate'
import ImageDrop from '../../components/ImageDrop'
import PageHead from '../../components/PageHead'
import TagInput from '../../components/TagInput'
import ThemePicker from '../../components/ThemePicker'
import { mb } from '../../lib/format'
import { useLoad } from '../../lib/useLoad'

type FileItem = { id: string; name: string; size: number; format: string; label: string }
type SeriesKind = 'manga' | 'book'

/** Série (manga ou livre). Création : /studio/serie/nouvelle?type=manga|book — modification : /studio/serie/:id/modifier */
export default function SeriesEditor() {
  const { id } = useParams()
  const edit = !!id
  const [sp] = useSearchParams()
  const nav = useNavigate()
  const meta = useLoad(() => api.meta(), [])
  const existing = useLoad(() => (id ? api.work(id) : Promise.resolve(null)), [id])
  const [kind, setKind] = useState<SeriesKind>(sp.get('type') === 'book' ? 'book' : 'manga')
  const [title, setTitle] = useState('')
  const [synopsis, setSynopsis] = useState('')
  const [genre, setGenre] = useState<string | null>(null)
  const [theme, setTheme] = useState<Theme | null>(null)
  const [cover, setCover] = useState<{ id: string; url: string } | null>(null)
  const [files, setFiles] = useState<FileItem[]>([])
  const [published, setPublished] = useState(true)
  const [completed, setCompleted] = useState(false)
  const [tags, setTags] = useState<string[]>([])
  const [language, setLanguage] = useState('fr')
  const [mature, setMature] = useState(false)
  const [copyright, setCopyright] = useState('all_rights')
  const [busy, setBusy] = useState('')
  const [err, setErr] = useState('')
  const fileInput = useRef<HTMLInputElement>(null)

  useEffect(() => { if (meta.data && !theme && !id) { const { key, label, ...t } = meta.data.presets[0]; setTheme({ ...t, preset: key }) } }, [meta.data, theme, id])
  useEffect(() => {
    const w = existing.data
    if (!w) return
    setKind(w.kind === 'book' ? 'book' : 'manga'); setTitle(w.title); setSynopsis(w.synopsis); setGenre(w.genre); setTheme(w.theme)
    setCover(w.cover_url ? { id: w.cover_url.split('/').pop()!, url: w.cover_url } : null)
    setFiles(w.files.map(f => ({ id: f.id, name: f.name, size: f.size, format: f.format, label: f.label })))
    setPublished(w.is_published); setCompleted(w.is_completed)
    setTags(w.tags ?? []); setLanguage(w.language ?? 'fr'); setMature(!!w.mature); setCopyright(w.copyright ?? 'all_rights')
  }, [existing.data])

  const gateSector = edit ? 'any' : kind === 'manga' ? 'drawing' : 'writing'
  const ready = meta.data && theme && (!edit || existing.data)
  const lim = meta.data?.limits
  const genres = kind === 'manga' ? meta.data?.mangaGenres : meta.data?.genres

  const addFile = async (file?: File) => {
    if (!file || !lim) return
    setBusy('file'); setErr('')
    try { const u: Uploaded = await api.upload(file, lim.docMb); setFiles(fs => [...fs, { id: u.id, name: u.name, size: u.size, format: u.format, label: '' }]) }
    catch (e) { setErr((e as Error).message) } finally { setBusy('') }
  }

  const submit = async () => {
    setBusy('save'); setErr('')
    try {
      const body = { title, synopsis, genre, theme: theme!, is_published: published, is_completed: completed, cover_file_id: cover?.id ?? null, tags, language, mature, copyright, ...(kind === 'book' ? { files: files.map(f => ({ file_id: f.id, label: f.label })) } : {}) }
      if (edit) { await api.updateWork(id!, body); nav(`/studio/serie/${id}`, { replace: true }) }
      else { const r = await api.createWork({ kind, ...body }); nav(`/studio/serie/${r.id}/chapitre/nouveau`, { replace: true }) } // on enchaîne sur le premier chapitre
    } catch (e) { setErr((e as Error).message); setBusy('') }
  }

  return (
    <AuthorGate sector={gateSector} title={edit ? 'Modifier la série' : 'Nouvelle série'}>
      {!ready ? <><PageHead title="Série" back /><p className="empty">{meta.error ?? existing.error ?? 'Chargement…'}</p></> : (
        <>
          <PageHead title={edit ? 'Modifier la série' : kind === 'manga' ? 'Nouveau manga' : 'Nouveau livre'} back
            right={<button className="btn" disabled={!title.trim() || !!busy} onClick={submit}>{busy === 'save' ? '…' : edit ? 'Enregistrer' : 'Créer'}</button>} />
          {!edit && <p className="pad muted">{kind === 'manga' ? 'Un manga se publie chapitre par chapitre, chaque chapitre étant une suite de pages.' : 'Un livre se publie chapitre par chapitre, comme sur Wattpad. Tes lecteurs sont prévenus à chaque sortie.'}</p>}
          <input className="field title-field" placeholder={kind === 'manga' ? 'Titre du manga' : 'Titre du livre'} maxLength={lim!.title} value={title} onChange={e => setTitle(e.target.value)} />

          <b className="label">Genre</b>
          <div className="tabs">{genres?.map(g => <button key={g} type="button" className={'tab' + (genre === g ? ' on' : '')} onClick={() => setGenre(genre === g ? null : g)}>{g}</button>)}</div>

          <b className="label">Couverture</b>
          <ImageDrop value={cover} onChange={setCover} maxMb={lim!.imageMb} label="Ajouter une couverture" />
          <textarea className="area" placeholder="Synopsis : de quoi parle ton histoire ?" maxLength={lim!.synopsis} value={synopsis} onChange={e => setSynopsis(e.target.value)} />

          {kind === 'book' && (
            <>
              <p className="pad"><b>Fichiers du livre</b> <small className="muted">(facultatif) PDF, EPUB, DOCX ou TXT · max {lim!.docMb} Mo</small></p>
              {files.map(f => (
                <div key={f.id} className="card row pad">
                  <span className="chip">{f.format.toUpperCase()}</span>
                  <div className="grow"><span className="ellipsis block">{f.name}</span><small className="muted">{mb(f.size)}</small></div>
                  <button type="button" className="icon" aria-label="Retirer" onClick={() => setFiles(fs => fs.filter(x => x.id !== f.id))}>✕</button>
                </div>
              ))}
              {files.length < lim!.files && (
                <>
                  <button type="button" className="btn dark wide" disabled={busy === 'file'} onClick={() => fileInput.current?.click()}>{busy === 'file' ? 'Envoi en cours…' : '+ Ajouter un fichier'}</button>
                  <input ref={fileInput} type="file" hidden accept=".pdf,.epub,.docx,.txt,application/pdf,application/epub+zip,text/plain" onChange={e => { void addFile(e.target.files?.[0]); e.target.value = '' }} />
                </>
              )}
              <ThemePicker meta={meta.data!} value={theme!} onChange={setTheme} title={title} sample={synopsis} />
            </>
          )}

          <b className="label">Tags <small>facultatif</small></b>
          <TagInput value={tags} onChange={setTags} max={meta.data!.maxTags} />

          <b className="label">Langue et droits</b>
          <select className="field" value={language} onChange={e => setLanguage(e.target.value)} aria-label="Langue">
            {Object.entries(meta.data!.languages).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
          <select className="field" value={copyright} onChange={e => setCopyright(e.target.value)} aria-label="Droits d’auteur">
            {Object.entries(meta.data!.copyrights).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>

          <b className="label">Statut</b>
          <div className="setting"><div>Public adulte (18+)<small>Signale les thèmes ou images pour adultes.</small></div><button type="button" className={'switch' + (mature ? ' on' : '')} onClick={() => setMature(!mature)} aria-label="Public adulte" /></div>
          <div className="setting"><div>Série terminée<small>Sinon, elle apparaît « en cours ».</small></div><button type="button" className={'switch' + (completed ? ' on' : '')} onClick={() => setCompleted(!completed)} aria-label="Terminée" /></div>
          <div className="setting"><div>{published ? 'Visible' : 'Brouillon'}<small>{published ? 'Visible par tous dès le premier chapitre publié.' : 'Visible par toi seul.'}</small></div><button type="button" className={'switch' + (published ? ' on' : '')} onClick={() => setPublished(!published)} aria-label="Visible" /></div>
          {err && <p className="err">{err}</p>}
        </>
      )}
    </AuthorGate>
  )
}
