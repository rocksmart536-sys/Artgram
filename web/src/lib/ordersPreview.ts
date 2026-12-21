import type { ActionBody, NewOrder, Order, OrderAction, OrdersBackend, OrderSettings } from './orders'

/** APERÇU DE DÉVELOPPEMENT : un faux serveur en mémoire pour parcourir les écrans de commandes avant que le vrai backend existe.
 *  Chargé uniquement si VITE_ORDERS_PREVIEW=1 en `npm run dev` ; une bannière « Mode aperçu » est affichée partout. Rien n'est envoyé nulle part. */

const me = { id: 1, name: 'Toi (aperçu)', handle: '@toi', avatar_url: null }
const other = { id: 2, name: 'Mina (aperçu)', handle: '@mina', avatar_url: null }
const now = () => new Date().toISOString()

let mine: OrderSettings = {
  enabled: true, intro: 'Illustrations et portraits, style semi-réaliste. Délais indicatifs.',
  kinds: [
    { id: 'k1', title: 'Portrait en buste', description: 'Un personnage, fond simple.', price: 150, days: 5 },
    { id: 'k2', title: 'Illustration complète', description: 'Personnage + décor.', price: 400, days: 10 },
  ],
  fields: [{ id: 'f1', label: 'Nom et caractéristiques du personnage', required: true }, { id: 'f2', label: 'Palette de couleurs souhaitée', required: false }],
  allow_references: true,
}
const sample = (id: number, status: Order['status'], payment: Order['payment'], asClient: boolean): Order => ({
  id, status, payment, kind: { id: 'k1', title: 'Portrait en buste' }, price: 150,
  brief: 'Un portrait de mon personnage principal, cheveux argentés, regard déterminé, ambiance nocturne.',
  answers: [{ label: 'Nom et caractéristiques du personnage', value: 'Aiko, 22 ans, épéiste' }], references: [],
  client: asClient ? me : other, artist: asClient ? other : me, artist_note: null, delivery: null, created_at: now(), updated_at: now(),
})
let orders: Order[] = [
  sample(101, 'pending', 'unpaid', false), sample(102, 'accepted', 'unpaid', false), sample(103, 'in_progress', 'paid', false), sample(104, 'done', 'paid', false), sample(105, 'refused', 'unpaid', false),
  sample(201, 'pending', 'unpaid', true), sample(202, 'accepted', 'unpaid', true),
]
let seq = 300
const wait = <T,>(v: T) => new Promise<T>(r => setTimeout(() => r(v), 250))
const find = (id: string | number) => { const o = orders.find(x => String(x.id) === String(id)); if (!o) throw new Error('Commande introuvable'); return o }

export const preview: OrdersBackend & { simulatePayment(id: string | number): Promise<void> } = {
  available: () => wait(true),
  artistSettings: () => wait(mine),
  mySettings: () => wait(mine),
  saveSettings: async s => { mine = s; return wait(mine) },
  list: async role => wait(orders.filter(o => (role === 'client' ? o.client.id === me.id : o.artist.id === me.id))),
  get: async id => wait(find(id)),
  create: async (n: NewOrder) => {
    const kind = mine.kinds.find(k => k.id === n.kind_id) ?? mine.kinds[0]
    const o: Order = { ...sample(++seq, 'pending', 'unpaid', true), kind: { id: kind.id, title: kind.title }, price: kind.price, brief: n.brief,
      answers: n.answers.map(a => ({ label: mine.fields.find(f => f.id === a.field_id)?.label ?? a.field_id, value: a.value })), references: [] }
    orders = [o, ...orders]; return wait(o)
  },
  act: async (id, action: OrderAction, body?: ActionBody) => {
    const o = find(id)
    if (action === 'accept') o.status = 'accepted'
    if (action === 'refuse') { o.status = 'refused'; o.artist_note = body?.note || null }
    if (action === 'start') o.status = 'in_progress'
    if (action === 'deliver') { o.status = 'done'; o.delivery = { url: null, note: body?.note || null } }
    if (action === 'cancel') o.status = 'cancelled'
    o.updated_at = now(); return wait({ ...o })
  },
  invoice: async id => wait({ invoice_url: `preview:${id}` }),
  simulatePayment: async id => { const o = find(id); o.payment = 'paid'; o.updated_at = now(); await wait(0) },
}
