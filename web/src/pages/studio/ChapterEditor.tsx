import { useEffect, useRef, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { api, type Kind } from '../../api'
import AuthorGate from '../../components/AuthorGate'
import PageHead from '../../components/PageHead'
import Publishing, { type PublishMode } from '../../components/Publishing'
import { useLoad } from '../../lib/useLoad'

type Page = { id: string; url: string }
const fileId = (url: string) => url.split('/').pop()!

/** Chapitre. Création : /studio/serie/:id/chapitre/nouveau — modification : /studio/chapitre/:cid/modifier */
export default function ChapterEditor() {
  const { id, cid } = useParams()
  const nav = useNavigate()
  const meta = useLoad(() => api.meta(), [])
  const existing = useLoad(() => (cid ? api.chapter(cid) : Promise.resolve(null)), [cid])
  const workId = id ?? existing.data?.work_id
  const work = useLoad(() => (workId ? api.work(workId) : Promise.resolve(null)), [workId])
  const [title, setTitle] = useState('')
  const [content, setContent] = useState('')
  const [pages, setPages] = useState<Page[]>([])
  const [mode, setMode] = useState<PublishMode>('now')
  const [at, setAt] = useState('')
  const [busy, setBusy] = useState('')
  const [progress, setProgress] = useState('')
  const [err, setErr] = useState('')
  const input = useRef<HTMLInputElement>(null)
  const kind: Kind | undefined = work.data?.kind

  useEffect(() => {
    const c = existing.data
    if (!c) return
    setTitle(c.title); setContent(c.content); setPages(c.pages.map(url => ({ id: fileId(url), url })))
    if (c.is_published) setMode('now'); else if (c.publish_at) { setMode('schedule'); setAt(toLocal(c.publish_at)) } else setMode('draft')
  }, [existing.data])
  useEffect(() => { if (!cid && work.data && !title) setTitle(`Chapitre ${work.data.chapters.length + 1}`) }, [cid, work.data]) // eslint-disable-line react-hooks/exhaustive-deps

  const lim = meta.data?.limits
  const wasPublished = !!existing.data?.is_published

  // Envoi des pages une par une, dans l'ordre de sélection
  const addPages = async (list: FileList | null) => {
    if (!list?.length || !lim) return
    const files = [...list].slice(0, lim.pages - pages.length)
    setBusy('pages'); setErr('')
    try {
      for (const [i, f] of files.entries()) {
        setProgress(`Envoi de la page ${i + 1} sur ${files.length}…`)
        const u = await api.upload(f, lim.imageMb)
        setPages(p => [...p, { id: u.id, url: u.url }])
      }
    } catch (e) { setErr((e as Error).message) } finally { setBusy(''); setProgress('') }
  }
  const move = (i: number, d: -1 | 1) => setPages(p => { const n = [...p]; const j = i + d; if (j < 0 || j >= n.length) return n; [n[i], n[j]] = [n[j], n[i]]; return n })

  const manga = kind === 'manga'
  const ready = !!title.trim() && (manga ? pages.length > 0 : mode === 'draft' || !!content.trim()) && (mode !== 'schedule' || !!at) && !busy

  const save = async () => {
    setBusy('save'); setErr('')
    try {
      const body = { title, ...(manga ? { pages: pages.map(p => p.id) } : { content }), publish: mode, ...(mode === 'schedule' ? { publish_at: new Date(at).toISOString() } : {}) }
      // Un chapitre déjà publié le reste : on n'envoie « publier maintenant » que s'il ne l'était pas
      const payload = cid && wasPublished && mode === 'now' ? { ...body, publish: undefined } : body
      if (cid) await api.updateChapter(cid, payload); else await api.addChapter(id!, payload)
      nav(`/serie/${workId}`, { replace: true })
    } catch (e) { setErr((e as Error).message); setBusy('') }
  }
  const remove = async () => {
    if (!cid || !confirm('Supprimer ce chapitre ?')) return
    try { await api.deleteChapter(cid); nav(`/serie/${workId}`, { replace: true }) } catch (e) { setErr((e as Error).message) }
  }

  const loading = !meta.data || !work.data || (cid && !existing.data)
  return (
    <AuthorGate sector="any" title="Chapitre">
      {loading ? <><PageHead title="Chapitre" back /><p className="empty">{meta.error ?? work.error ?? existing.error ?? 'Chargement…'}</p></> : (
        <>
          <PageHead title={cid ? 'Modifier le chapitre' : 'Nouveau chapitre'} back
            right={<button className="btn" disabled={!ready} onClick={save}>{busy === 'save' ? '…' : mode === 'now' ? (cid && wasPublished ? 'Enregistrer' : 'Publier') : mode === 'schedule' ? 'Programmer' : 'Enregistrer'}</button>} />
          <p className="pad muted">{work.data!.title}</p>
          <input className="field" placeholder="Titre du chapitre" maxLength={lim!.title} value={title} onChange={e => setTitle(e.target.value)} />

          {manga ? (
            <>
              <p className="pad"><b>Pages</b> <small className="muted">{pages.length} / {lim!.pages} · {lim!.imageMb} Mo max chacune · dans l’ordre de lecture</small></p>
              <div className="page-grid">
                {pages.map((p, i) => (
                  <div key={p.id} className="page-tile">
                    <img src={p.url} alt={`Page ${i + 1}`} loading="lazy" />
                    <span className="page-n">{i + 1}</span>
                    <div className="page-acts">
                      <button type="button" aria-label="Monter" disabled={i === 0} onClick={() => move(i, -1)}>‹</button>
                      <button type="button" aria-label="Retirer" onClick={() => setPages(pp => pp.filter(x => x.id !== p.id))}>✕</button>
                      <button type="button" aria-label="Descendre" disabled={i === pages.length - 1} onClick={() => move(i, 1)}>›</button>
                    </div>
                  </div>
                ))}
              </div>
              {pages.length < lim!.pages && (
                <>
                  <button type="button" className="btn dark wide" disabled={busy === 'pages'} onClick={() => input.current?.click()}>{busy === 'pages' ? progress || 'Envoi…' : pages.length ? '+ Ajouter des pages' : '+ Choisir les pages du chapitre'}</button>
                  <input ref={input} type="file" multiple hidden accept="image/jpeg,image/png,image/webp,image/gif" onChange={e => { void addPages(e.target.files); e.target.value = '' }} />
                </>
              )}
              <small className="muted pad block">Sélectionne plusieurs images d’un coup : elles sont envoyées dans l’ordre des fichiers. Tu peux ensuite les réordonner avec ‹ ›.</small>
            </>
          ) : (
            <>
              <textarea className="area tall" placeholder="Écrivez votre chapitre ici…" maxLength={lim!.chapter} value={content} onChange={e => setContent(e.target.value)} />
              <small className="muted pad block">{content.length.toLocaleString('fr-FR')} / {lim!.chapter.toLocaleString('fr-FR')} caractères</small>
            </>
          )}

          <Publishing mode={mode} at={at} onMode={setMode} onAt={setAt} />
          {wasPublished && mode === 'draft' && <p className="muted pad">Le chapitre sera retiré de la lecture jusqu’à sa republication.</p>}
          {err && <p className="err">{err}</p>}
          {cid && <button className="btn ghost wide" onClick={remove}>Supprimer ce chapitre</button>}
        </>
      )}
    </AuthorGate>
  )
}

function toLocal(iso: string) {
  const d = new Date(iso); const p = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`
}
