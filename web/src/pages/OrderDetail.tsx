import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { api } from '../api'
import { Avatar } from '../components/Art'
import PageHead from '../components/PageHead'
import OrderPay from '../components/OrderPay'
import { OrdersNotice, StatusChip, Timeline } from '../components/OrderBits'
import { useT } from '../i18n'
import { timeAgo } from '../lib/format'
import { useMe } from '../lib/me'
import { haptic, notifyHaptic, openFile } from '../lib/telegram'
import { ordersApi, roleOf, stars, type ActionBody, type Order, type OrderAction } from '../lib/orders'
import { useLoad } from '../lib/useLoad'

type Panel = null | 'refuse' | 'deliver' | 'cancel'

/** Détail d'une commande, pour le client comme pour l'artiste : avancement, informations, et actions possibles selon le statut. */
export default function OrderDetail() {
  const { id } = useParams()
  const { t } = useT()
  const { me } = useMe()
  const { data: order, setData, error, loading } = useLoad(() => ordersApi.get(id!), [id])
  const [panel, setPanel] = useState<Panel>(null)
  const [note, setNote] = useState('')
  const [file, setFile] = useState<{ id: string; name: string } | null>(null)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')

  const head = <PageHead title={order ? t('o.d.title', { id: order.id }) : t('o.title')} back />
  if (loading && !order) return <>{head}<p className="empty">{t('common.loading')}</p></>
  if (error || !order) return <>{head}<div className="empty big"><h2>{t('common.notFound')}</h2><p>{error}</p></div></>
  const role = roleOf(order, me?.id)
  const other = role === 'artist' ? order.client : order.artist

  const run = async (action: OrderAction, body?: ActionBody) => {
    haptic(); setBusy(true); setErr('')
    try { setData(await ordersApi.act(order.id, action, body)); setPanel(null); setNote(''); setFile(null); notifyHaptic('success') }
    catch (e) { notifyHaptic('error'); setErr(t('o.a.failed', { msg: (e as Error).message })) } finally { setBusy(false) }
  }
  const pickFile = async (f?: File) => {
    if (!f) return
    setBusy(true); setErr('')
    try { const u = await api.upload(f, 25); setFile({ id: u.id, name: u.name }) } catch (e) { setErr((e as Error).message) } finally { setBusy(false) }
  }
  const upd = (o: Order) => setData(o)
  const canCancel = role === 'client' && (order.status === 'pending' || (order.status === 'accepted' && order.payment !== 'paid'))

  return (
    <>
      {head}
      <OrdersNotice available={true} />
      <div className="od-top">
        <div className="od-title"><b>{order.kind.title}</b><span className="od-price big">{stars(order.price)}</span></div>
        <div className="row wchips"><StatusChip status={order.status} />
          {order.status === 'accepted' && order.payment !== 'paid' && <span className="chip warn">{t('o.p.unpaid')}</span>}
          {order.payment === 'paid' && <span className="chip ok">{t('o.p.paid')}</span>}
          {order.payment === 'refunded' && <span className="chip">{t('o.p.refunded')}</span>}
        </div>
      </div>
      <Timeline status={order.status} />

      <Link to={`/artiste/${other.id}`} className="card od-who">
        <Avatar src={other.avatar_url} name={other.name} />
        <div className="grow"><small className="muted block">{role === 'artist' ? t('o.d.client') : t('o.d.artist')}</small><b>{other.name}</b>{other.handle && <small className="muted block">{other.handle}</small>}</div>
        <small className="muted">{t('o.d.created', { when: timeAgo(order.created_at) })}</small>
      </Link>

      <section className="card od-body">
        <h2 className="od-h">{t('o.d.brief')}</h2><p className="od-text">{order.brief}</p>
        {order.answers.length > 0 && <><h2 className="od-h">{t('o.d.answers')}</h2>{order.answers.map(a => <div key={a.label} className="od-qa"><small className="muted">{a.label}</small><p>{a.value}</p></div>)}</>}
        {order.references.length > 0 && <><h2 className="od-h">{t('o.d.refs')}</h2><div className="od-refs">{order.references.map(r => <a key={r.url} className="od-ref" href={r.url} target="_blank" rel="noreferrer"><img src={r.url} alt="" /></a>)}</div></>}
      </section>

      {order.artist_note && <section className="card od-body"><h2 className="od-h">{t('o.d.artistNote')}</h2><p className="od-text">{order.artist_note}</p></section>}
      {order.delivery && (
        <section className="card od-body"><h2 className="od-h">{t('o.d.delivery')}</h2>
          {order.delivery.note && <p className="od-text">{order.delivery.note}</p>}
          {order.delivery.url && <button className="btn dark" onClick={() => openFile(order.delivery!.url!, true)}>{t('o.d.openFile')}</button>}
        </section>
      )}

      {/* Actions selon le rôle et le statut */}
      <div className="od-actions">
        {order.status === 'refused' && <p className="od-state">{t('o.d.refusedMsg')}</p>}
        {order.status === 'cancelled' && <p className="od-state">{t('o.d.cancelledMsg')}</p>}
        {order.status === 'done' && <p className="od-ok">✓ {t('o.d.doneMsg')}</p>}

        {role === 'client' && order.status === 'pending' && <p className="od-state">{t('o.d.awaitingArtist')}</p>}
        {role === 'client' && order.status === 'accepted' && <OrderPay order={order} onUpdated={upd} />}
        {role === 'client' && order.status === 'in_progress' && <p className="od-state">{t('o.d.paidWait')}</p>}

        {role === 'artist' && order.status === 'pending' && panel !== 'refuse' && (
          <div className="st-actions"><button className="st-btn st-btn-ghost" disabled={busy} onClick={() => setPanel('refuse')}>{t('o.a.refuse')}</button><button className="st-btn" disabled={busy} onClick={() => void run('accept')}>{t('o.a.accept')}</button></div>
        )}
        {role === 'artist' && order.status === 'accepted' && (order.payment === 'paid'
          ? <><p className="od-state">{t('o.d.paidStart')}</p><button className="st-btn" disabled={busy} onClick={() => void run('start')}>{t('o.a.start')}</button></>
          : <p className="od-state">{t('o.d.awaitingPay')}</p>)}
        {role === 'artist' && order.status === 'in_progress' && panel !== 'deliver' && <button className="st-btn" onClick={() => setPanel('deliver')}>{t('o.a.deliver')}</button>}

        {panel === 'refuse' && (
          <div className="od-panel">
            <label className="st-label">{t('o.a.refuseReason')}<textarea className="st-input st-area" rows={3} maxLength={500} value={note} onChange={e => setNote(e.target.value)} /></label>
            <div className="st-actions"><button className="st-btn st-btn-ghost" disabled={busy} onClick={() => setPanel(null)}>{t('common.cancel')}</button><button className="st-btn st-btn-danger" disabled={busy} onClick={() => void run('refuse', { note: note.trim() || undefined })}>{t('o.a.refuseConfirm')}</button></div>
          </div>
        )}
        {panel === 'deliver' && (
          <div className="od-panel">
            <label className="st-label">{t('o.a.deliverNote')}<textarea className="st-input st-area" rows={3} maxLength={1000} value={note} onChange={e => setNote(e.target.value)} /></label>
            <label className="od-file">{file ? `✓ ${file.name}` : t('o.a.deliverFile')}<input type="file" accept="image/*" hidden disabled={busy} onChange={e => { void pickFile(e.target.files?.[0]); e.target.value = '' }} /></label>
            <div className="st-actions"><button className="st-btn st-btn-ghost" disabled={busy} onClick={() => setPanel(null)}>{t('common.cancel')}</button><button className="st-btn" disabled={busy} onClick={() => void run('deliver', { note: note.trim() || undefined, file_id: file?.id })}>{t('o.a.deliverConfirm')}</button></div>
          </div>
        )}

        {canCancel && panel !== 'cancel' && <button className="link od-cancel" onClick={() => setPanel('cancel')}>{t('o.a.cancel')}</button>}
        {panel === 'cancel' && (
          <div className="od-panel"><strong>{t('o.a.cancelConfirm')}</strong>
            <div className="st-actions"><button className="st-btn st-btn-ghost" disabled={busy} onClick={() => setPanel(null)}>{t('o.a.keep')}</button><button className="st-btn st-btn-danger" disabled={busy} onClick={() => void run('cancel')}>{t('o.a.cancel')}</button></div>
          </div>
        )}
        {err && <p className="err" role="alert">{err}</p>}
      </div>
    </>
  )
}
