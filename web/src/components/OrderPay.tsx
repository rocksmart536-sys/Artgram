import { useState } from 'react'
import { useT } from '../i18n'
import { haptic, notifyHaptic } from '../lib/telegram'
import { openStarsInvoice, ordersApi, PREVIEW, stars, type Order } from '../lib/orders'

const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))

/** Paiement d'une commande acceptée en Telegram Stars.
 *  1) le serveur crée la facture (invoice) ; 2) Telegram affiche sa fenêtre de paiement ; 3) on relit la commande côté serveur :
 *  seule la réponse du serveur (payment === 'paid') confirme le paiement, jamais le retour de la fenêtre Telegram. */
export default function OrderPay({ order, onUpdated }: { order: Order; onUpdated: (o: Order) => void }) {
  const { t } = useT()
  const [phase, setPhase] = useState<'idle' | 'opening' | 'verifying' | 'done' | 'timeout'>('idle')
  const [msg, setMsg] = useState('')
  const verifying = phase === 'verifying' || order.payment === 'processing'

  const pay = async () => {
    haptic(); setMsg(''); setPhase('opening')
    try {
      const { invoice_url } = await ordersApi.invoice(order.id)
      const r = await openStarsInvoice(invoice_url, order.id)
      if (r === 'unsupported') { setMsg(t('o.a.payOutside')); setPhase('idle'); return }
      if (r === 'cancelled') { setMsg(t('o.a.payCancelled')); setPhase('idle'); return }
      if (r === 'failed') { notifyHaptic('error'); setMsg(t('o.a.payFailed')); setPhase('idle'); return }
      setPhase('verifying')
      for (let i = 0; i < 8; i++) {
        await sleep(i === 0 ? 600 : 1500)
        const o = await ordersApi.get(order.id)
        onUpdated(o)
        if (o.payment === 'paid') { notifyHaptic('success'); setPhase('done'); return }
      }
      setPhase('timeout')
    } catch (e) { notifyHaptic('error'); setMsg(t('o.a.failed', { msg: (e as Error).message })); setPhase('idle') }
  }

  if (order.payment === 'paid' || phase === 'done') return <p className="od-ok" role="status">✓ {t('o.a.payDone')}</p>
  return (
    <div className="od-pay">
      <button className="st-btn" onClick={() => void pay()} disabled={phase === 'opening' || verifying}>
        {phase === 'opening' ? t('o.a.paying') : t('o.a.pay', { n: order.price.toLocaleString() })}
      </button>
      <p className="od-hint muted">{t('o.a.payHint')}</p>
      {verifying && <p className="od-hint" role="status">{t('o.a.payVerifying')}</p>}
      {phase === 'timeout' && <p className="od-hint" role="status">{t('o.a.payTimeout')}</p>}
      {msg && <p className="od-hint" role="alert">{msg}</p>}
      {PREVIEW && <small className="muted">{stars(order.price)} · {t('o.a.previewPay')}</small>}
    </div>
  )
}
