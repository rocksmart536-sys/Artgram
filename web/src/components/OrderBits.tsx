import { Link } from 'react-router-dom'
import { Avatar } from './Art'
import { useT, type Key } from '../i18n'
import { FLOW, PREVIEW, stars, type Order, type OrderStatus } from '../lib/orders'
import { timeAgo } from '../lib/format'

const TONE: Record<OrderStatus, string> = { pending: 'warn', accepted: 'soon', in_progress: 'soon', done: 'ok', refused: 'bad', cancelled: '' }

export function StatusChip({ status }: { status: OrderStatus }) {
  const { t } = useT()
  return <span className={`chip od-status ${TONE[status]}`}>{t(`o.s.${status}` as Key)}</span>
}

/** Avancement d'une commande : demande → acceptée → en cours → terminée. Les commandes refusées ou annulées n'ont pas de parcours. */
export function Timeline({ status }: { status: OrderStatus }) {
  const { t } = useT()
  const at = FLOW.indexOf(status)
  if (at < 0) return null
  return (
    <ol className="od-flow" aria-label={t('o.title')}>
      {FLOW.map((s, i) => (
        <li key={s} className={i < at ? 'past' : i === at ? 'now' : ''} aria-current={i === at ? 'step' : undefined}>
          <i aria-hidden="true">{i < at ? '✓' : i + 1}</i><span>{t(`o.s.${s}` as Key)}</span>
        </li>
      ))}
    </ol>
  )
}

/** Bannière affichée tant que le serveur ne gère pas les commandes. Aucune action n'est alors possible. */
export function OrdersNotice({ available }: { available: boolean | null }) {
  const { t } = useT()
  if (PREVIEW) return <div className="od-note preview" role="note">{t('o.previewBanner')}</div>
  if (available !== false) return null
  return (
    <div className="od-note" role="status">
      <b>⭐ {t('o.unavailableTitle')}</b>
      <p>{t('o.unavailableBody')}</p>
    </div>
  )
}

/** Ligne de la liste des commandes (côté client comme côté artiste). */
export function OrderCard({ order, as }: { order: Order; as: 'client' | 'artist' }) {
  const { t } = useT()
  const who = as === 'artist' ? order.client : order.artist
  const toPay = as === 'client' && order.status === 'accepted' && order.payment === 'unpaid'
  return (
    <Link to={`/commande/${order.id}`} className="card od-card">
      <Avatar src={who.avatar_url} name={who.name} />
      <div className="grow od-main">
        <b className="ellipsis">{order.kind.title}</b>
        <small className="muted ellipsis">{as === 'artist' ? t('o.card.from', { name: who.name }) : t('o.card.to', { name: who.name })} · {timeAgo(order.updated_at)}</small>
        <span className="od-tags"><StatusChip status={order.status} />{toPay && <span className="chip warn">{t('o.p.unpaid')}</span>}{order.payment === 'paid' && <span className="chip ok">{t('o.p.paid')}</span>}</span>
      </div>
      <span className="od-price">{stars(order.price)}</span>
    </Link>
  )
}
