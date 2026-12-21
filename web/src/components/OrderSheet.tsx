import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { api } from '../api'
import { useT } from '../i18n'
import { haptic, notifyHaptic } from '../lib/telegram'
import { MAX_REFERENCES, MIN_BRIEF, ordersApi, stars, type OrderSettings } from '../lib/orders'
import { CloseIcon } from './Icons'
import Portal from './Portal'

type Ref = { id: string; url: string }

/** Formulaire « Commander » d'un client : type, description, informations demandées, références, puis récapitulatif avant envoi.
 *  Envoyer la demande ne paie rien : l'artiste doit d'abord accepter (le paiement se fait ensuite, sur la page de la commande). */
export default function OrderSheet({ artist, settings, onClose }: { artist: { id: number; name: string }; settings: OrderSettings; onClose: () => void }) {
  const { t } = useT()
  const nav = useNavigate()
  const [kindId, setKindId] = useState(settings.kinds.length === 1 ? settings.kinds[0].id : '')
  const [brief, setBrief] = useState('')
  const [answers, setAnswers] = useState<Record<string, string>>({})
  const [refs, setRefs] = useState<Ref[]>([])
  const [step, setStep] = useState<'form' | 'recap'>('form')
  const [busy, setBusy] = useState(false)
  const [upBusy, setUpBusy] = useState(false)
  const [err, setErr] = useState('')
  const kind = settings.kinds.find(k => k.id === kindId)

  const validate = (): string => {
    if (!kind) return t('o.form.errKind')
    if (brief.trim().length < MIN_BRIEF) return t('o.form.errBrief', { n: MIN_BRIEF })
    const miss = settings.fields.find(f => f.required && !(answers[f.id] ?? '').trim())
    return miss ? t('o.form.errField', { label: miss.label }) : ''
  }
  const review = () => { const e = validate(); setErr(e); if (!e) { haptic(); setStep('recap') } }

  const addRef = async (f?: File) => {
    if (!f) return
    setUpBusy(true); setErr('')
    try { const u = await api.upload(f, 10); setRefs(r => [...r, { id: u.id, url: u.url }]) } catch (e) { setErr((e as Error).message) } finally { setUpBusy(false) }
  }
  const submit = async () => {
    if (!kind) return
    haptic(); setBusy(true); setErr('')
    try {
      const o = await ordersApi.create({
        artist_id: artist.id, kind_id: kind.id, brief: brief.trim(),
        answers: settings.fields.filter(f => (answers[f.id] ?? '').trim()).map(f => ({ field_id: f.id, value: answers[f.id].trim() })),
        reference_file_ids: refs.map(r => r.id),
      })
      notifyHaptic('success'); onClose(); nav(`/commande/${o.id}`)
    } catch (e) { notifyHaptic('error'); setErr((e as Error).message); setBusy(false) }
  }

  const title = t('o.form.title', { name: artist.name })
  return (
    <Portal>
      <div className="sh-back" onClick={busy ? undefined : onClose}>
        <div className="sh od-sheet" role="dialog" aria-modal="true" aria-label={title} onClick={e => e.stopPropagation()}>
          <header className="sh-head"><h2>{step === 'recap' ? t('o.form.recap') : title}</h2><button className="pn-icon" onClick={onClose} disabled={busy} aria-label={t('common.close')}><CloseIcon /></button></header>

          {step === 'form' ? (
            <>
              <p className="sh-lead muted">{t('o.form.lead')}</p>
              {settings.intro && <p className="od-intro">{settings.intro}</p>}
              {settings.kinds.length === 0 ? <p className="empty">{t('o.form.noKinds')}</p> : (
                <>
                  <span className="st-label">{t('o.form.kind')}</span>
                  <div className="od-kinds" role="radiogroup" aria-label={t('o.form.kind')}>
                    {settings.kinds.map(k => (
                      <button key={k.id} type="button" role="radio" aria-checked={kindId === k.id} className={'od-kind' + (kindId === k.id ? ' on' : '')} onClick={() => { haptic(); setKindId(k.id) }}>
                        <span className="od-kind-top"><b>{k.title}</b><span className="od-price">{stars(k.price)}</span></span>
                        {k.description && <small className="muted">{k.description}</small>}
                        {k.days ? <small className="muted">{t('o.form.days', { n: k.days })}</small> : null}
                      </button>
                    ))}
                  </div>

                  <label className="st-label" htmlFor="od-brief">{t('o.form.brief')}</label>
                  <textarea id="od-brief" className="st-input st-area" rows={5} maxLength={2000} value={brief} placeholder={t('o.form.briefPh')} onChange={e => setBrief(e.target.value)} />
                  <p className="st-count">{t('o.form.briefHint')} · {brief.length}/2000</p>

                  {settings.fields.map(f => (
                    <label key={f.id} className="st-label">{f.label}{!f.required && <small> ({t('common.optional')})</small>}
                      <input className="st-input" maxLength={300} value={answers[f.id] ?? ''} onChange={e => setAnswers(a => ({ ...a, [f.id]: e.target.value }))} />
                    </label>
                  ))}

                  {settings.allow_references && (
                    <>
                      <span className="st-label">{t('o.form.refs')}</span>
                      <p className="od-hint muted">{t('o.form.refsHint', { n: MAX_REFERENCES })}</p>
                      <div className="od-refs">
                        {refs.map(r => (
                          <div key={r.id} className="od-ref"><img src={r.url} alt="" /><button type="button" aria-label={t('o.form.removeRef')} onClick={() => setRefs(x => x.filter(y => y.id !== r.id))}>✕</button></div>
                        ))}
                        {refs.length < MAX_REFERENCES && (
                          <label className="od-ref add">{upBusy ? t('o.form.uploading') : t('o.form.addRef')}
                            <input type="file" accept="image/jpeg,image/png,image/webp" hidden disabled={upBusy} onChange={e => { void addRef(e.target.files?.[0]); e.target.value = '' }} />
                          </label>
                        )}
                      </div>
                    </>
                  )}
                  {err && <p className="sh-err" role="alert">{err}</p>}
                  <button className="st-btn" onClick={review} disabled={upBusy}>{t('o.form.next')}</button>
                </>
              )}
            </>
          ) : (
            <>
              <div className="od-recap">
                <div className="od-recap-row"><span className="muted">{t('o.form.kind')}</span><b>{kind?.title}</b></div>
                <div className="od-recap-row col"><span className="muted">{t('o.d.brief')}</span><p>{brief.trim()}</p></div>
                {settings.fields.filter(f => (answers[f.id] ?? '').trim()).map(f => <div key={f.id} className="od-recap-row col"><span className="muted">{f.label}</span><p>{answers[f.id].trim()}</p></div>)}
                {refs.length > 0 && <div className="od-refs">{refs.map(r => <div key={r.id} className="od-ref"><img src={r.url} alt="" /></div>)}</div>}
                <div className="od-recap-row total"><span>{t('o.form.total')}</span><b className="od-price">{kind ? stars(kind.price) : ''}</b></div>
              </div>
              <p className="od-hint muted">{t('o.form.payNote')}</p>
              {err && <p className="sh-err" role="alert">{err}</p>}
              <div className="st-actions">
                <button className="st-btn st-btn-ghost" onClick={() => { setStep('form'); setErr('') }} disabled={busy}>{t('o.form.edit')}</button>
                <button className="st-btn" onClick={() => void submit()} disabled={busy}>{busy ? t('o.form.sending') : t('o.form.confirm')}</button>
              </div>
            </>
          )}
        </div>
      </div>
    </Portal>
  )
}
