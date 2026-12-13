import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { api, type Theme } from '../../api'
import AuthorGate from '../../components/AuthorGate'
import ImageDrop from '../../components/ImageDrop'
import PageHead from '../../components/PageHead'
import ThemePicker from '../../components/ThemePicker'
import { useLoad } from '../../lib/useLoad'

/** Poème ou texte (pièce unique du Hub). Création : /studio/ecrit — modification : /studio/ecrit/:id */
export default function OneShotEditor() {
  const { id } = useParams()
  const edit = !!id
  const nav = useNavigate()
  const meta = useLoad(() => api.meta(), [])
  const existing = useLoad(() => (id ? api.work(id) : Promise.resolve(null)), [id])
  const [kind, setKind] = useState<'poem' | 'text'>('poem')
  const [title, setTitle] = useState('')
  const [content, setContent] = useState('')
  const [genre, setGenre] = useState<string | null>(null)
  const [theme, setTheme] = useState<Theme | null>(null)
  const [cover, setCover] = useState<{ id: string; url: string } | null>(null)
  const [published, setPublished] = useState(true)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')

  useEffect(() => { if (meta.data && !theme && !id) { const { key, label, ...t } = meta.data.presets[0]; setTheme({ ...t, preset: key }) } }, [meta.data, theme, id])
  useEffect(() => {
    const w = existing.data
    if (!w) return
    setKind(w.kind === 'text' ? 'text' : 'poem'); setTitle(w.title); setContent(w.content); setGenre(w.genre); setTheme(w.theme)
    setCover(w.cover_url ? { id: w.cover_url.split('/').pop()!, url: w.cover_url } : null); setPublished(w.is_published)
  }, [existing.data])

  const ready = meta.data && theme && (!edit || existing.data)
  const lim = meta.data?.limits
  const max = lim ? (kind === 'poem' ? lim.poem : lim.text) : 20000

  const submit = async () => {
    setBusy(true); setErr('')
    try {
      const body = { title, content, genre, theme: theme!, is_published: published, cover_file_id: cover?.id ?? null }
      const res = edit ? (await api.updateWork(id!, body), { id }) : await api.createWork({ kind, ...body })
      nav(`/ecrit/${res.id}`, { replace: true })
    } catch (e) { setErr((e as Error).message); setBusy(false) }
  }

  return (
    <AuthorGate sector="writing" title={edit ? 'Modifier' : 'Poème ou texte'}>
      {!ready ? <><PageHead title="Écrire" back /><p className="empty">{meta.error ?? existing.error ?? 'Chargement…'}</p></> : (
        <>
          <PageHead title={edit ? 'Modifier' : 'Écrire'} back right={<button className="btn" disabled={!title.trim() || !content.trim() || busy} onClick={submit}>{busy ? '…' : edit ? 'Enregistrer' : published ? 'Publier' : 'Enregistrer'}</button>} />
          {!edit && (
            <div className="tabs">
              {(['poem', 'text'] as const).map(k => <button key={k} type="button" className={'tab' + (kind === k ? ' on' : '')} onClick={() => setKind(k)}>{k === 'poem' ? 'Poème' : 'Texte'}</button>)}
            </div>
          )}
          <input className="field" placeholder="Titre" maxLength={lim!.title} value={title} onChange={e => setTitle(e.target.value)} />
          <p className="pad"><b>Genre</b></p>
          <div className="tabs">{meta.data!.genres.map(g => <button key={g} type="button" className={'tab' + (genre === g ? ' on' : '')} onClick={() => setGenre(genre === g ? null : g)}>{g}</button>)}</div>
          <textarea className="area tall" placeholder={kind === 'poem' ? 'Écrivez votre poème…' : 'Écrivez votre texte…'} maxLength={max} value={content} onChange={e => setContent(e.target.value)} />
          <small className="muted pad block">{content.length.toLocaleString('fr-FR')} / {max.toLocaleString('fr-FR')} caractères</small>
          <p className="pad"><b>Image d’illustration</b> <small className="muted">(facultatif)</small></p>
          <ImageDrop value={cover} onChange={setCover} maxMb={lim!.imageMb} label="Ajouter une image" short />
          <ThemePicker meta={meta.data!} value={theme!} onChange={setTheme} title={title} sample={content} />
          <div className="row between pad"><span>{published ? 'Publié sur le Hub' : 'Brouillon (visible par vous seul)'}</span><button type="button" className={'switch' + (published ? ' on' : '')} onClick={() => setPublished(!published)} aria-label="Publier" /></div>
          {err && <p className="err">{err}</p>}
        </>
      )}
    </AuthorGate>
  )
}
