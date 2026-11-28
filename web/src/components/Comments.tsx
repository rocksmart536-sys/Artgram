import { useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../api'
import { Avatar } from './Art'
import { timeAgo, useLoad } from '../writing'

export default function Comments({ workId, ownerId, meId, onCount }: { workId: number; ownerId: number; meId: number | null; onCount: (n: number) => void }) {
  const { data, setData, error } = useLoad(() => api.comments(workId), [workId])
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const send = async () => {
    if (!text.trim() || busy) return
    setBusy(true); setErr('')
    try { const c = await api.addComment(workId, text.trim()); const next = [...(data ?? []), c]; setData(next); onCount(next.length); setText('') }
    catch (e) { setErr((e as Error).message) } finally { setBusy(false) }
  }
  const del = async (id: number) => {
    try { await api.deleteComment(workId, id); const next = (data ?? []).filter(c => c.id !== id); setData(next); onCount(next.length) } catch (e) { setErr((e as Error).message) }
  }
  return (
    <section className="comments">
      <p className="pad"><b>Commentaires</b></p>
      {error && <p className="empty">{error}</p>}
      {data?.map(c => (
        <div key={c.id} className="comment row">
          <Link to={`/artiste/${c.user_id}`}><Avatar hue={285} src={c.author_avatar ?? undefined} /></Link>
          <div className="grow"><b>{c.author_name}</b> <small className="muted">{timeAgo(c.created_at)}</small><p className="ctext">{c.body}</p></div>
          {(c.user_id === meId || ownerId === meId) && <button className="icon" aria-label="Supprimer" onClick={() => del(c.id)}>✕</button>}
        </div>
      ))}
      {data && !data.length && <p className="muted pad">Aucun commentaire pour l’instant.</p>}
      <div className="composer">
        <input value={text} maxLength={1000} placeholder="Ajouter un commentaire" onChange={e => setText(e.target.value)} onKeyDown={e => e.key === 'Enter' && send()} />
        <button className="btn" disabled={busy || !text.trim()} onClick={send}>Envoyer</button>
      </div>
      {err && <p className="err">{err}</p>}
    </section>
  )
}
