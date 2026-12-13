import { useCallback, useEffect, useRef, useState } from 'react'
import { api, type SupportMsg } from '../api'
import { haptic, notifyHaptic } from '../lib/telegram'
import { timeAgo } from '../lib/format'
import { CloseIcon } from './Icons'

const SUBJECTS = ['Question', 'Problème technique', 'Publication', 'Mon compte', 'Suggestion', 'Autre']
const POLL_MS = 8000

/** Chat avec le service : tu écris, l'équipe répond depuis son groupe Telegram et la réponse arrive ici. */
export default function SupportSheet({ onClose }: { onClose: () => void }) {
  const [items, setItems] = useState<SupportMsg[] | null>(null)
  const [subject, setSubject] = useState('Question')
  const [text, setText] = useState('')
  const [sending, setSending] = useState(false)
  const [err, setErr] = useState('')
  const list = useRef<HTMLDivElement>(null)
  const last = useRef('')

  const load = useCallback(async () => {
    try {
      const r = await api.supportThread()
      setItems(cur => {
        const sig = r.items.map(m => m.id).join(',')
        if (cur && sig === last.current) return cur // rien n'a changé
        last.current = sig
        return r.items
      })
    } catch { setItems(cur => cur ?? []) }
  }, [])

  useEffect(() => {
    void load()
    const t = setInterval(() => document.visibilityState === 'visible' && void load(), POLL_MS)
    return () => clearInterval(t)
  }, [load])
  useEffect(() => { list.current?.scrollTo({ top: list.current.scrollHeight }) }, [items?.length])

  const first = items !== null && items.length === 0
  const ok = text.trim().length >= 2 && !sending

  const submit = async () => {
    if (!ok) return
    haptic(); setSending(true); setErr('')
    try {
      const m = await api.sendSupport(first ? subject : 'Suivi', text.trim())
      setItems(x => { const next = [...(x ?? []), m]; last.current = next.map(i => i.id).join(','); return next })
      setText(''); notifyHaptic('success')
    } catch (e) {
      notifyHaptic('error')
      setErr(e instanceof Error && e.message ? e.message : 'Envoi impossible pour le moment. Réessaie dans un instant.')
    } finally { setSending(false) }
  }

  return (
    <div className="sh-back" onClick={onClose}>
      <div className="sh sp-sheet" role="dialog" aria-modal="true" aria-label="Service Artgram" onClick={e => e.stopPropagation()}>
        <header className="sh-head"><h2>Service Artgram</h2><button className="pn-icon" onClick={onClose} aria-label="Fermer"><CloseIcon /></button></header>
        <div className="sp-list" ref={list}>
          {items === null && <p className="muted sp-empty">Chargement…</p>}
          {first && <div className="sp-empty"><p><strong>Une question, un problème, une idée ?</strong></p><p className="muted">Écris-nous : l’équipe te répond ici, dans l’app.</p></div>}
          {items?.map(m => (
            <div key={m.id} className={`sp-msg ${m.fromTeam ? 'team' : 'me'}`}>
              {m.fromTeam && <span className="sp-who">Équipe Artgram</span>}
              <p>{m.body}</p><span className="sp-time">{timeAgo(m.createdAt)}</span>
            </div>
          ))}
        </div>
        {first && (
          <div className="sh-chips" role="radiogroup" aria-label="Sujet">
            {SUBJECTS.map(s => <button key={s} role="radio" aria-checked={subject === s} className={`st-chip ${subject === s ? 'on' : ''}`} onClick={() => setSubject(s)}>{s}</button>)}
          </div>
        )}
        {err && <p className="sh-err" role="alert">{err}</p>}
        <div className="sp-compose">
          <textarea value={text} maxLength={1000} rows={1} placeholder="Écris ton message…" aria-label="Message au service"
            onChange={e => { setText(e.target.value); setErr('') }}
            onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey && window.matchMedia('(hover: hover)').matches) { e.preventDefault(); void submit() } }} />
          <button className="st-btn st-btn-primary sp-send" disabled={!ok} onClick={() => void submit()}>{sending ? '…' : 'Envoyer'}</button>
        </div>
      </div>
    </div>
  )
}
