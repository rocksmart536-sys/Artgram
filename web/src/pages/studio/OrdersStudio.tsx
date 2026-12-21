import { useEffect, useState } from 'react'
import AuthorGate from '../../components/AuthorGate'
import PageHead from '../../components/PageHead'
import Tabs from '../../components/Tabs'
import { OrdersNotice } from '../../components/OrderBits'
import { OrdersList } from '../Orders'
import { useT } from '../../i18n'
import { haptic, notifyHaptic } from '../../lib/telegram'
import { EMPTY_SETTINGS, MAX_FIELDS, MAX_KINDS, MAX_STARS, newId, ordersApi, useOrdersAvailable, type OrderSettings } from '../../lib/orders'

type KindDraft = { id: string; title: string; description: string; price: string; days: string }

/** Espace artiste « Commandes » : demandes reçues et réglages (activation, créations proposées, tarifs en ⭐, informations demandées). */
export default function OrdersStudio() {
  const { t } = useT()
  const [tab, setTab] = useState<'requests' | 'settings'>('requests')
  const labels = { requests: t('o.tab.requests'), settings: t('o.tab.settings') }
  return (
    <AuthorGate sector="any" title={t('o.title')}>
      <PageHead title={t('o.title')} back />
      <Tabs items={[labels.requests, labels.settings]} value={labels[tab]} onChange={v => setTab(v === labels.settings ? 'settings' : 'requests')} />
      {tab === 'requests' ? <OrdersList role="artist" /> : <SettingsEditor />}
    </AuthorGate>
  )
}

function SettingsEditor() {
  const { t } = useT()
  const available = useOrdersAvailable()
  const [loaded, setLoaded] = useState(false)
  const [enabled, setEnabled] = useState(false)
  const [intro, setIntro] = useState('')
  const [kinds, setKinds] = useState<KindDraft[]>([])
  const [fields, setFields] = useState<OrderSettings['fields']>([])
  const [refs, setRefs] = useState(true)
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)

  const fill = (s: OrderSettings) => {
    setEnabled(s.enabled); setIntro(s.intro); setFields(s.fields); setRefs(s.allow_references)
    setKinds(s.kinds.map(k => ({ id: k.id, title: k.title, description: k.description, price: String(k.price), days: k.days ? String(k.days) : '' })))
  }
  useEffect(() => {
    if (available === null) return
    if (!available) { fill(EMPTY_SETTINGS); setLoaded(true); return }
    ordersApi.mySettings().then(fill).catch(() => fill(EMPTY_SETTINGS)).finally(() => setLoaded(true))
  }, [available])

  const setKind = (id: string, p: Partial<KindDraft>) => setKinds(k => k.map(x => (x.id === id ? { ...x, ...p } : x)))
  const setField = (id: string, p: Partial<OrderSettings['fields'][number]>) => setFields(f => f.map(x => (x.id === id ? { ...x, ...p } : x)))

  const save = async () => {
    setMsg(null)
    if (enabled && !kinds.length) return setMsg({ ok: false, text: t('o.set.errKind') })
    if (kinds.some(k => !k.title.trim())) return setMsg({ ok: false, text: t('o.set.errTitle') })
    if (kinds.some(k => !/^\d+$/.test(k.price.trim()) || Number(k.price) < 1 || Number(k.price) > MAX_STARS)) return setMsg({ ok: false, text: t('o.set.errPrice', { max: MAX_STARS.toLocaleString() }) })
    if (fields.some(f => !f.label.trim())) return setMsg({ ok: false, text: t('o.set.errField') })
    haptic(); setBusy(true)
    try {
      const saved = await ordersApi.saveSettings({
        enabled, intro: intro.trim(), allow_references: refs,
        kinds: kinds.map(k => ({ id: k.id, title: k.title.trim(), description: k.description.trim(), price: Number(k.price), days: /^\d+$/.test(k.days.trim()) && Number(k.days) > 0 ? Number(k.days) : null })),
        fields: fields.map(f => ({ ...f, label: f.label.trim() })),
      })
      fill(saved); notifyHaptic('success'); setMsg({ ok: true, text: t('o.set.saved') })
    } catch (e) { notifyHaptic('error'); setMsg({ ok: false, text: (e as Error).message }) } finally { setBusy(false) }
  }

  const locked = available !== true
  return (
    <>
      <OrdersNotice available={available} />
      {!loaded ? <p className="empty">{t('common.loading')}</p> : (
        <fieldset className="od-set" disabled={locked || busy}>
          <button type="button" className="setting" role="switch" aria-checked={enabled} onClick={() => { haptic(); setEnabled(!enabled) }}>
            <span><b>{t('o.set.enable')}</b><small>{t('o.set.enableHint')}</small></span>
            <span className={'switch' + (enabled ? ' on' : '')} aria-hidden="true" />
          </button>

          <label className="label" htmlFor="od-intro">{t('o.set.intro')}</label>
          <textarea id="od-intro" className="area" rows={3} maxLength={500} value={intro} placeholder={t('o.set.introPh')} onChange={e => setIntro(e.target.value)} />

          <h2 className="sec-h">{t('o.set.kinds')}</h2>
          <p className="sec-sub">{t('o.set.kindsHint')}</p>
          {kinds.map(k => (
            <div key={k.id} className="card od-edit">
              <input className="field" maxLength={60} value={k.title} placeholder={t('o.set.kindTitle')} aria-label={t('o.set.kindTitle')} onChange={e => setKind(k.id, { title: e.target.value })} />
              <input className="field" maxLength={160} value={k.description} placeholder={t('o.set.kindDesc')} aria-label={t('o.set.kindDesc')} onChange={e => setKind(k.id, { description: e.target.value })} />
              <div className="od-edit-row">
                <label>{t('o.set.kindPrice')}<input className="field" inputMode="numeric" value={k.price} onChange={e => setKind(k.id, { price: e.target.value.replace(/\D/g, '') })} /></label>
                <label>{t('o.set.kindDays')}<input className="field" inputMode="numeric" value={k.days} onChange={e => setKind(k.id, { days: e.target.value.replace(/\D/g, '') })} /></label>
              </div>
              <button type="button" className="link od-remove" onClick={() => setKinds(x => x.filter(y => y.id !== k.id))}>{t('o.set.removeKind')}</button>
            </div>
          ))}
          {kinds.length < MAX_KINDS && <button type="button" className="btn dark sm" onClick={() => setKinds(x => [...x, { id: newId(), title: '', description: '', price: '', days: '' }])}>{t('o.set.addKind')}</button>}
          <p className="hint">{t('o.set.starsNote')}</p>

          <h2 className="sec-h">{t('o.set.fields')}</h2>
          <p className="sec-sub">{t('o.set.fieldsHint')}</p>
          {fields.map(f => (
            <div key={f.id} className="card od-edit">
              <input className="field" maxLength={120} value={f.label} placeholder={t('o.set.fieldLabel')} aria-label={t('o.set.fieldLabel')} onChange={e => setField(f.id, { label: e.target.value })} />
              <label className="od-check"><input type="checkbox" checked={f.required} onChange={e => setField(f.id, { required: e.target.checked })} />{t('o.set.fieldRequired')}</label>
              <button type="button" className="link od-remove" onClick={() => setFields(x => x.filter(y => y.id !== f.id))}>{t('o.set.removeField')}</button>
            </div>
          ))}
          {fields.length < MAX_FIELDS && <button type="button" className="btn dark sm" onClick={() => setFields(x => [...x, { id: newId(), label: '', required: false }])}>{t('o.set.addField')}</button>}

          <button type="button" className="setting od-refs-set" role="switch" aria-checked={refs} onClick={() => { haptic(); setRefs(!refs) }}>
            <span><b>{t('o.set.refs')}</b><small>{t('o.set.refsHint')}</small></span>
            <span className={'switch' + (refs ? ' on' : '')} aria-hidden="true" />
          </button>

          {msg && <p className={msg.ok ? 'od-ok' : 'err'} role={msg.ok ? 'status' : 'alert'}>{msg.text}</p>}
          <button type="button" className="btn wide" disabled={locked || busy} onClick={() => void save()}>{busy ? t('o.set.saving') : t('o.set.save')}</button>
        </fieldset>
      )}
    </>
  )
}
