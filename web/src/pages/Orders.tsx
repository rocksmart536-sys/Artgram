import { useEffect, useState } from 'react'
import { useT, type Key } from '../i18n'
import PageHead from '../components/PageHead'
import Tabs from '../components/Tabs'
import { OrderCard, OrdersNotice } from '../components/OrderBits'
import { ordersApi, STATUSES, useOrdersAvailable, type Order, type OrderStatus } from '../lib/orders'

/** Suivi des commandes passées par l'utilisateur (côté client) : liste filtrable par statut. */
export function OrdersList({ role }: { role: 'client' | 'artist' }) {
  const { t } = useT()
  const available = useOrdersAvailable()
  const [list, setList] = useState<Order[] | null>(null)
  const [error, setError] = useState('')
  const [filter, setFilter] = useState<OrderStatus | 'all'>('all')
  useEffect(() => {
    if (available !== true) return
    let live = true
    ordersApi.list(role).then(l => { if (live) setList(l) }).catch(e => { if (live) setError((e as Error).message) })
    return () => { live = false }
  }, [available, role])

  const label = (f: OrderStatus | 'all') => (f === 'all' ? t('o.req.all') : t(`o.s.${f}` as Key))
  const count = (f: OrderStatus | 'all') => (list ?? []).filter(o => f === 'all' || o.status === f).length
  const items = (['all', ...STATUSES] as const).filter(f => f === 'all' || count(f) > 0 || f === filter)
  const shown = (list ?? []).filter(o => filter === 'all' || o.status === filter)
  const tabLabel = (f: OrderStatus | 'all') => `${label(f)}${list ? ` (${count(f)})` : ''}`

  return (
    <>
      <OrdersNotice available={available} />
      {available === true && (
        <>
          {list && list.length > 0 && <Tabs items={items.map(tabLabel)} value={tabLabel(filter)} onChange={v => setFilter(items.find(f => tabLabel(f) === v) ?? 'all')} />}
          {shown.map(o => <OrderCard key={o.id} order={o} as={role} />)}
          {list && !shown.length && <p className="empty">{list.length ? t('o.req.emptyFilter') : role === 'client' ? t('o.req.emptyMine') : t('o.req.empty')}</p>}
          {!list && !error && <p className="empty">{t('common.loading')}</p>}
          {error && <p className="empty">{error}</p>}
        </>
      )}
    </>
  )
}

export default function Orders() {
  const { t } = useT()
  return (<><PageHead title={t('o.mine')} back /><OrdersList role="client" /></>)
}
