import { useCallback, useEffect, useRef, useState } from 'react'
import { api, type SupportMsg } from '../api'
import { haptic, notifyHaptic } from '../lib/telegram'
import { timeAgo } from '../lib/format'
import { CloseIcon } from './Icons'
import { useT, type Key } from '../i18n'

const SUBJECTS: [string, Key][] = [['question', 'sp.sbj.question'], ['tech', 'sp.sbj.tech'], ['post', 'sp.sbj.post'], ['account', 'sp.sbj.account'], ['idea', 'sp.sbj.idea'], ['other', 'sp.sbj.other']]
const POLL_MS = 8000

/** Chat avec le service : tu écris, l'équipe répond depuis son groupe Telegram et la réponse arrive ici. */
export default function SupportSheet({ onClose }: { onClose: () => void }) {
  const { t } = useT()
  const [items, setItems] = useState<SupportMsg[] | null>(null)
  const [subject, setSubject] = useState('question')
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
    const timer = setInterval(() => document.visibilityState === 'visible' && void load(), POLL_MS)
    return () => clearInterval(timer)
  }, [load])
  useEffect(() => { list.current?.scrollTo({ top: list.current.scrollHeight }) }, [items?.length])

  const first = items !== null && items.length === 0
  const ok = text.trim().length >= 2 && !sending

  const submit = async () => {
    if (!ok) return
    haptic(); setSending(true); setErr('')
    try {
      const m = await api.sendSupport(first ? t(SUBJECTS.find(s => s[0] === subject)![1]) : t('sp.followUp'), text.trim())
      setItems(x => { const next = [...(x ?? []), m]; last.current = next.map(i => i.id).join(','); return next })
      setText(''); notifyHaptic('success')
    } catch (e) {
      notifyHaptic('error')
      setErr(e instanceof Error && e.message ? e.message : t('sp.sendError'))
    } finally { setSending(false) }
  }

  return (
    <div className="sh-back" onClick={onClose}>
      <div className="sh sp-sheet" role="dialog" aria-modal="true" aria-label={t('sp.title')} onClick={e => e.stopPropagation()}>
        <header className="sh-head"><h2>{t('sp.title')}</h2><button className="pn-icon" onClick={onClose} aria-label={t('common.close')}><CloseIcon /></button></header>
        <div className="sp-list" ref={list}>
          {items === null && <p className="muted sp-empty">{t('common.loading')}</p>}
          {first && <div className="sp-empty"><p><strong>{t('sp.emptyTitle')}</strong></p><p className="muted">{t('sp.emptyText')}</p></div>}
          {items?.map(m => (
            <div key={m.id} className={`sp-msg ${m.fromTeam ? 'team' : 'me'}`}>
              {m.fromTeam && <span className="sp-who">{t('sp.team')}</span>}
              <p>{m.body}</p><span className="sp-time">{timeAgo(m.createdAt)}</span>
            </div>
          ))}
        </div>
        {first && (
          <div className="sh-chips" role="radiogroup" aria-label={t('sp.subject')}>
            {SUBJECTS.map(([k, label]) => <button key={k} role="radio" aria-checked={subject === k} className={`st-chip ${subject === k ? 'on' : ''}`} onClick={() => setSubject(k)}>{t(label)}</button>)}
          </div>
        )}
        {err && <p className="sh-err" role="alert">{err}</p>}
        <div className="sp-compose">
          <textarea value={text} maxLength={1000} rows={1} placeholder={t('sp.placeholder')} aria-label={t('sp.aria')}
            onChange={e => { setText(e.target.value); setErr('') }}
            onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey && window.matchMedia('(hover: hover)').matches) { e.preventDefault(); void submit() } }} />
          <button className="st-btn st-btn-primary sp-send" disabled={!ok} onClick={() => void submit()}>{sending ? '…' : t('common.send')}</button>
        </div>
      </div>
    </div>
  )
}
