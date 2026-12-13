import { useCallback, useEffect, useRef, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { api, type Kind } from '../../api'
import AuthorGate from '../../components/AuthorGate'
import ImageDrop from '../../components/ImageDrop'
import MangaPages from '../../components/MangaPages'
import PageHead from '../../components/PageHead'
import Portal from '../../components/Portal'
import Publishing, { type PublishMode } from '../../components/Publishing'
import RichEditor from '../../components/RichEditor'
import { toLocalInput } from '../../lib/format'
import { useLoad } from '../../lib/useLoad'
import { useSettings } from '../../lib/settings'

// ───────── Pages d'un manga : envoi, contrôle, ordre ─────────
type PageItem = { key: string; id?: string; url: string; name: string; state: 'wait' | 'up' | 'ok' | 'err'; w?: number; h?: number; size?: number; error?: string; file?: File }
const fileId = (url: string) => url.split('/').pop()!
const natural = (a: string, b: string) => a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' })

/** Chapitre. Création : /studio/serie/:id/chapitre/nouveau — modification : /studio/chapitre/:cid/modifier */
export default function ChapterEditor() {
  const { id, cid } = useParams()
  const nav = useNavigate()
  const [s] = useSettings()
  const meta = useLoad(() => api.meta(), [])
  const existing = useLoad(() => (cid ? api.chapter(cid) : Promise.resolve(null)), [cid])
  const workId = id ?? existing.data?.work_id
  const work = useLoad(() => (workId ? api.work(workId) : Promise.resolve(null)), [workId])
  const kind: Kind | undefined = work.data?.kind
  const manga = kind === 'manga'

  const [title, setTitle] = useState('')
  const [content, setContent] = useState('')
  const [note, setNote] = useState('')
  const [pages, setPages] = useState<PageItem[]>([])
  const [thumb, setThumb] = useState<{ id: string; url: string } | null>(null)
  const [mode, setMode] = useState<PublishMode>('now')
  const [at, setAt] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const [preview, setPreview] = useState(false)
  const [previewMode, setPreviewMode] = useState<'scroll' | 'paged'>(s.mangaMode)
  const [saved, setSaved] = useState<string>('')
  const [restored, setRestored] = useState<{ title: string; content: string; note: string } | null>(null)
  const input = useRef<HTMLInputElement>(null)
  const loadedRef = useRef(false)
  const draftKey = `artgram:draft:${cid ? 'c' + cid : 'n' + workId}`

  // Chargement d'un chapitre existant
  useEffect(() => {
    const c = existing.data
    if (!c) return
    setTitle(c.title); setContent(c.content); setNote(c.author_note ?? '')
    setPages(c.pages.map(url => ({ key: url, id: fileId(url), url, name: fileId(url).slice(0, 8), state: 'ok' as const })))
    setThumb(c.thumb_url ? { id: fileId(c.thumb_url), url: c.thumb_url } : null)
    if (c.is_published) setMode('now'); else if (c.publish_at) { setMode('schedule'); setAt(toLocalInput(new Date(c.publish_at))) } else setMode('draft')
    loadedRef.current = true
  }, [existing.data])
  useEffect(() => {
    if (!cid && work.data && !loadedRef.current) {
      setTitle(`Chapitre ${work.data.chapters.length + 1}`); loadedRef.current = true
    }
  }, [cid, work.data])

  // Sauvegarde automatique sur l'appareil (texte des livres) : on ne perd jamais ce qu'on écrit
  useEffect(() => {
    if (!loadedRef.current || manga) return
    const t = setTimeout(() => {
      try { localStorage.setItem(draftKey, JSON.stringify({ title, content, note, at: Date.now() })); setSaved(new Date().toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })) } catch { /* stockage plein : ignoré */ }
    }, 1200)
    return () => clearTimeout(t)
  }, [title, content, note, manga, draftKey])
  useEffect(() => {
    if (!work.data || manga) return
    try {
      const d = JSON.parse(localStorage.getItem(draftKey) ?? 'null') as { title: string; content: string; note: string } | null
      if (d && d.content?.trim() && d.content !== (existing.data?.content ?? '')) setRestored(d)
    } catch { /* brouillon illisible */ }
  }, [work.data, existing.data, manga, draftKey])

  const lim = meta.data?.limits

  // ───── envoi des pages (2 à la fois), triées par nom de fichier comme Webtoon
  const upload = useCallback(async (item: PageItem) => {
    setPages(p => p.map(x => (x.key === item.key ? { ...x, state: 'up', error: undefined } : x)))
    try {
      const u = await api.upload(item.file!, meta.data?.limits.imageMb ?? 10)
      setPages(p => p.map(x => (x.key === item.key ? { ...x, id: u.id, url: u.url, state: 'ok', file: undefined } : x)))
    } catch (e) { setPages(p => p.map(x => (x.key === item.key ? { ...x, state: 'err', error: (e as Error).message } : x))) }
  }, [meta.data])
  const addPages = async (list: FileList | null) => {
    if (!list?.length || !lim) return
    const files = [...list].filter(f => f.type.startsWith('image/')).sort((a, b) => natural(a.name, b.name)).slice(0, lim.pages - pages.length)
    const items: PageItem[] = await Promise.all(files.map(f => new Promise<PageItem>(res => {
      const url = URL.createObjectURL(f); const im = new Image()
      const base = { key: `${f.name}-${f.size}-${Math.random()}`, url, name: f.name, state: 'wait' as const, size: f.size, file: f }
      im.onload = () => res({ ...base, w: im.naturalWidth, h: im.naturalHeight }); im.onerror = () => res(base); im.src = url
    })))
    setPages(p => [...p, ...items])
    const queue = [...items]
    const worker = async () => { for (let it = queue.shift(); it; it = queue.shift()) await upload(it) }
    await Promise.all([worker(), worker()])
  }
  const move = (i: number, d: -1 | 1) => setPages(p => { const n = [...p]; const j = i + d; if (j < 0 || j >= n.length) return n; [n[i], n[j]] = [n[j], n[i]]; return n })
  const sortByName = () => setPages(p => [...p].sort((a, b) => natural(a.name, b.name)))

  const uploading = pages.some(p => p.state === 'wait' || p.state === 'up')
  const failed = pages.some(p => p.state === 'err')
  const widths = [...new Set(pages.map(p => p.w).filter(Boolean))]
  const warnings: string[] = []
  if (widths.length > 1) warnings.push('Les pages n’ont pas toutes la même largeur : l’affichage sera irrégulier sur téléphone.')
  if (pages.some(p => p.w && p.w < 600)) warnings.push('Certaines pages sont petites (moins de 600 px de large) et seront floues.')
  if (pages.some(p => (p.size ?? 0) > 5 * 1024 * 1024)) warnings.push('Certaines pages sont lourdes (plus de 5 Mo) : elles chargeront lentement.')

  const ready = !!title.trim() && !busy && (manga ? pages.length > 0 && !uploading && !failed : mode === 'draft' || !!content.trim()) && (mode !== 'schedule' || !!at)
  const wasPublished = !!existing.data?.is_published

  const save = async () => {
    setBusy(true); setErr('')
    try {
      const body = {
        title, author_note: note, publish: mode,
        ...(manga ? { pages: pages.map(p => p.id!), thumb_file_id: thumb?.id ?? null } : { content }),
        ...(mode === 'schedule' ? { publish_at: new Date(at).toISOString() } : {}),
      }
      // Un chapitre déjà publié le reste : on n'envoie « publier maintenant » que s'il ne l'était pas
      const payload = cid && wasPublished && mode === 'now' ? { ...body, publish: undefined } : body
      if (cid) await api.updateChapter(cid, payload); else await api.addChapter(id!, payload)
      try { localStorage.removeItem(draftKey) } catch { /* ignoré */ }
      nav(`/studio/serie/${workId}`, { replace: true })
    } catch (e) { setErr((e as Error).message); setBusy(false) }
  }
  const remove = async () => {
    if (!cid || !confirm('Supprimer ce chapitre ? Cette action est définitive.')) return
    try { await api.deleteChapter(cid); nav(`/studio/serie/${workId}`, { replace: true }) } catch (e) { setErr((e as Error).message) }
  }

  const loading = !meta.data || !work.data || (cid && !existing.data)
  const label = mode === 'now' ? (cid && wasPublished ? 'Enregistrer' : 'Publier') : mode === 'schedule' ? 'Programmer' : 'Enregistrer'
  return (
    <AuthorGate sector="any" title="Chapitre">
      {loading ? <><PageHead title="Chapitre" back /><p className="empty">{meta.error ?? work.error ?? existing.error ?? 'Chargement…'}</p></> : (
        <>
          <PageHead title={cid ? 'Modifier le chapitre' : 'Nouveau chapitre'} back right={<button className="btn" disabled={!ready} onClick={save}>{busy ? '…' : label}</button>} />
          <p className="crumb">{work.data!.title}{saved && !manga ? ` · brouillon enregistré à ${saved}` : ''}</p>

          {restored && (
            <div className="card notice">
              <b>Un brouillon plus récent existe sur cet appareil.</b>
              <div className="row wrap"><button className="btn sm" onClick={() => { setTitle(restored.title); setContent(restored.content); setNote(restored.note); setRestored(null) }}>Le restaurer</button>
                <button className="btn sm ghost" onClick={() => { try { localStorage.removeItem(draftKey) } catch { /* ignoré */ } setRestored(null) }}>Ignorer</button></div>
            </div>
          )}

          <input className="field title-field" placeholder="Titre du chapitre" maxLength={lim!.title} value={title} onChange={e => setTitle(e.target.value)} />

          {manga ? (
            <>
              <div className="row between"><b className="label" style={{ margin: 0 }}>Pages <small>{pages.length} / {lim!.pages}</small></b>
                <div className="row">{pages.length > 1 && <button className="link" onClick={sortByName}>Trier par nom</button>}
                  {pages.length > 0 && <button className="link" onClick={() => setPreview(true)}>Aperçu lecteur</button>}</div></div>
              <p className="hint">Largeur conseillée : 800 px. {lim!.imageMb} Mo maximum par page. Les pages sont triées par nom de fichier (1, 2, 10…) ; tu peux ensuite les déplacer.</p>
              <div className="page-grid">
                {pages.map((p, i) => (
                  <div key={p.key} className={'page-tile ' + p.state}>
                    <img src={p.url} alt={`Page ${i + 1}`} />
                    <span className="page-n">{i + 1}</span>
                    {p.state !== 'ok' && <div className="page-state">{p.state === 'err' ? <><small>{p.error ?? 'Échec'}</small><button className="btn sm" onClick={() => void upload(p)}>Réessayer</button></> : <small>{p.state === 'up' ? 'Envoi…' : 'En attente'}</small>}</div>}
                    {p.state === 'ok' && p.w && <span className="page-dim">{p.w}×{p.h}</span>}
                    <div className="page-acts">
                      <button type="button" aria-label="Avancer" disabled={i === 0} onClick={() => move(i, -1)}>‹</button>
                      <button type="button" aria-label="Retirer" onClick={() => setPages(pp => pp.filter(x => x.key !== p.key))}>✕</button>
                      <button type="button" aria-label="Reculer" disabled={i === pages.length - 1} onClick={() => move(i, 1)}>›</button>
                    </div>
                  </div>
                ))}
              </div>
              {pages.length < lim!.pages && (
                <>
                  <button type="button" className="btn dark wide" onClick={() => input.current?.click()}>{pages.length ? '+ Ajouter des pages' : '+ Choisir les pages du chapitre'}</button>
                  <input ref={input} type="file" multiple hidden accept="image/jpeg,image/png,image/webp,image/gif" onChange={e => { void addPages(e.target.files); e.target.value = '' }} />
                </>
              )}
              {uploading && <p className="hint">Envoi en cours : attends la fin avant de publier.</p>}
              {warnings.map(w => <p key={w} className="warn">⚠ {w}</p>)}

              <b className="label">Miniature du chapitre <small>facultatif : sinon, la première page</small></b>
              <ImageDrop value={thumb} onChange={setThumb} maxMb={lim!.imageMb} label="Choisir une miniature" short />
            </>
          ) : (
            <>
              <RichEditor value={content} onChange={setContent} max={lim!.chapter} fontSize={s.readerSize} />
              <div className="row wrap import">
                <label className="link">Importer un fichier texte (.txt)
                  <input type="file" hidden accept=".txt,text/plain" onChange={async e => {
                    const f = e.target.files?.[0]; e.target.value = ''
                    if (!f) return
                    const t = await f.text()
                    if (t.length > lim!.chapter) { setErr(`Fichier trop long (max ${lim!.chapter.toLocaleString('fr-FR')} caractères).`); return }
                    if (!content.trim() || confirm('Remplacer le texte actuel par le contenu du fichier ?')) setContent(t)
                  }} /></label>
              </div>
            </>
          )}

          <b className="label">Note de l’auteur <small>facultatif, affichée sous le chapitre</small></b>
          <textarea className="area" placeholder="Un mot pour tes lecteurs : remerciements, prochaine sortie…" maxLength={1000} value={note} onChange={e => setNote(e.target.value)} />

          <Publishing mode={mode} at={at} onMode={setMode} onAt={setAt} />
          {wasPublished && mode === 'draft' && <p className="hint">Le chapitre sera retiré de la lecture jusqu’à sa republication.</p>}
          {err && <p className="err">{err}</p>}
          {cid && <button className="btn danger wide" onClick={remove}>Supprimer ce chapitre</button>}

          {preview && (
            <Portal>
              <div className="preview-back" role="dialog" aria-modal="true" aria-label="Aperçu lecteur">
                <div className="preview-top">
                  <button className="icon" aria-label="Fermer l’aperçu" onClick={() => setPreview(false)}>✕</button>
                  <b>Aperçu lecteur</b>
                  <div className="ed-modes"><button className={previewMode === 'scroll' ? 'on' : ''} onClick={() => setPreviewMode('scroll')}>Défilement</button><button className={previewMode === 'paged' ? 'on' : ''} onClick={() => setPreviewMode('paged')}>Page par page</button></div>
                </div>
                <div className="preview-phone">
                  <h2 className="manga-title">{title || 'Sans titre'}</h2>
                  <MangaPages pages={pages.map(p => p.url)} mode={previewMode} fit={s.mangaFit} end={note ? <p className="author-note"><b>Note de l’auteur</b><br />{note}</p> : <p className="muted reader-end">Fin du chapitre.</p>} />
                </div>
              </div>
            </Portal>
          )}
        </>
      )}
    </AuthorGate>
  )
}
