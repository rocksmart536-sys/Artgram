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
import { useT } from '../../i18n'

type FileItem = { id: string; name: string; size: number; format: string; label: string }
type SeriesKind = 'manga' | 'book'

/** Série (manga ou livre). Création : /studio/serie/nouvelle?type=manga|book — modification : /studio/serie/:id/modifier */
export default function SeriesEditor() {
  const { t: tr } = useT()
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

  useEffect(() => { if (meta.data && !theme && !id) { const { key, label, ...rest } = meta.data.presets[0]; setTheme({ ...rest, preset: key }) } }, [meta.data, theme, id])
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
    <AuthorGate sector={gateSector} title={edit ? tr('se.edit') : tr('se.new')}>
      {!ready ? <><PageHead title={tr('series.title')} back /><p className="empty">{meta.error ?? existing.error ?? tr('common.loading')}</p></> : (
        <>
          <PageHead title={edit ? tr('se.edit') : kind === 'manga' ? tr('se.newManga') : tr('se.newBook')} back
            right={<button className="btn" disabled={!title.trim() || !!busy} onClick={submit}>{busy === 'save' ? '…' : edit ? tr('common.save') : tr('se.create')}</button>} />
          {!edit && <p className="pad muted">{kind === 'manga' ? tr('se.introManga') : tr('se.introBook')}</p>}
          <input className="field title-field" placeholder={kind === 'manga' ? tr('se.titleManga') : tr('se.titleBook')} maxLength={lim!.title} value={title} onChange={e => setTitle(e.target.value)} />

          <b className="label">{tr('se.genre')}</b>
          <div className="tabs">{genres?.map(g => <button key={g} type="button" className={'tab' + (genre === g ? ' on' : '')} onClick={() => setGenre(genre === g ? null : g)}>{g}</button>)}</div>

          <b className="label">{tr('se.cover')}</b>
          <ImageDrop value={cover} onChange={setCover} maxMb={lim!.imageMb} label={tr('se.addCover')} />
          <textarea className="area" placeholder={tr('se.synopsisPh')} maxLength={lim!.synopsis} value={synopsis} onChange={e => setSynopsis(e.target.value)} />

          {kind === 'book' && (
            <>
              <p className="pad"><b>{tr('se.files')}</b> <small className="muted">{tr('se.filesHint', { mb: lim!.docMb })}</small></p>
              {files.map(f => (
                <div key={f.id} className="card row pad">
                  <span className="chip">{f.format.toUpperCase()}</span>
                  <div className="grow"><span className="ellipsis block">{f.name}</span><small className="muted">{mb(f.size)}</small></div>
                  <button type="button" className="icon" aria-label={tr('nt.remove')} onClick={() => setFiles(fs => fs.filter(x => x.id !== f.id))}>✕</button>
                </div>
              ))}
              {files.length < lim!.files && (
                <>
                  <button type="button" className="btn dark wide" disabled={busy === 'file'} onClick={() => fileInput.current?.click()}>{busy === 'file' ? tr('nt.uploading') : tr('se.addFile')}</button>
                  <input ref={fileInput} type="file" hidden accept=".pdf,.epub,.docx,.txt,application/pdf,application/epub+zip,text/plain" onChange={e => { void addFile(e.target.files?.[0]); e.target.value = '' }} />
                </>
              )}
              <ThemePicker meta={meta.data!} value={theme!} onChange={setTheme} title={title} sample={synopsis} />
            </>
          )}

          <b className="label">{tr('se.tags')} <small>{tr('se.optional')}</small></b>
          <TagInput value={tags} onChange={setTags} max={meta.data!.maxTags} />

          <b className="label">{tr('se.langRights')}</b>
          <select className="field" value={language} onChange={e => setLanguage(e.target.value)} aria-label={tr('se.langAria')}>
            {Object.entries(meta.data!.languages).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
          <select className="field" value={copyright} onChange={e => setCopyright(e.target.value)} aria-label={tr('se.rightsAria')}>
            {Object.entries(meta.data!.copyrights).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>

          <b className="label">{tr('se.status')}</b>
          <div className="setting"><div>{tr('se.mature')}<small>{tr('se.matureHint')}</small></div><button type="button" className={'switch' + (mature ? ' on' : '')} onClick={() => setMature(!mature)} aria-label={tr('se.matureAria')} /></div>
          <div className="setting"><div>{tr('se.completed')}<small>{tr('se.completedHint')}</small></div><button type="button" className={'switch' + (completed ? ' on' : '')} onClick={() => setCompleted(!completed)} aria-label={tr('se.completedAria')} /></div>
          <div className="setting"><div>{published ? tr('se.visible') : tr('common.draft')}<small>{published ? tr('se.visibleHint') : tr('se.draftHint')}</small></div><button type="button" className={'switch' + (published ? ' on' : '')} onClick={() => setPublished(!published)} aria-label={tr('se.visibleAria')} /></div>
          {err && <p className="err">{err}</p>}
        </>
      )}
    </AuthorGate>
  )
}
