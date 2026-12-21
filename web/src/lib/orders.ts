import { useEffect, useState } from 'react'
import { req } from '../api'
import { tg } from './telegram'

/** Commandes personnalisées payées en Telegram Stars : types et client d'API.
 *
 *  ⚠ Le serveur actuel n'implémente PAS encore ces routes. Le frontend les appelle, détecte leur absence (voir useOrdersAvailable)
 *  et affiche alors « bientôt disponible » au lieu de simuler quoi que ce soit.
 *  Contrat attendu côté backend (à implémenter plus tard) :
 *    GET  /api/orders/capabilities            → { enabled: true }
 *    GET  /api/artists/:id/orders/settings    → OrderSettings            (public ; 404 si l'artiste n'accepte pas)
 *    GET  /api/orders/settings                → OrderSettings            (les miens)
 *    PUT  /api/orders/settings  (OrderSettings) → OrderSettings
 *    GET  /api/orders?role=client|artist      → Order[]
 *    GET  /api/orders/:id                     → Order                    (client ou artiste concerné seulement)
 *    POST /api/orders  (NewOrder)             → Order                    (statut « pending », paiement « unpaid »)
 *    POST /api/orders/:id/(accept|refuse|start|deliver|cancel)  → Order
 *    POST /api/orders/:id/invoice             → { invoice_url }          (createInvoiceLink de la Bot API, devise XTR)
 *  Le passage du paiement à « paid » ne doit venir que du serveur (webhook successful_payment du bot), jamais du frontend. */

export const MAX_STARS = 10000      // plafond de saisie d'un tarif (à ajuster selon les limites de Telegram)
export const MAX_KINDS = 8
export const MAX_FIELDS = 6
export const MAX_REFERENCES = 4
export const MIN_BRIEF = 20

export type OrderStatus = 'pending' | 'accepted' | 'in_progress' | 'done' | 'refused' | 'cancelled'
export type PaymentStatus = 'unpaid' | 'processing' | 'paid' | 'refunded'
export const STATUSES: OrderStatus[] = ['pending', 'accepted', 'in_progress', 'done', 'refused', 'cancelled']
/** Étapes d'une commande qui se déroule normalement (les autres statuts sont des fins de parcours). */
export const FLOW: OrderStatus[] = ['pending', 'accepted', 'in_progress', 'done']

export type OrderKind = { id: string; title: string; description: string; price: number; days: number | null }
export type OrderField = { id: string; label: string; required: boolean }
export type OrderSettings = { enabled: boolean; intro: string; kinds: OrderKind[]; fields: OrderField[]; allow_references: boolean }
export type OrderPerson = { id: number; name: string; handle: string | null; avatar_url: string | null }
export type Order = {
  id: number | string; status: OrderStatus; payment: PaymentStatus
  kind: { id: string; title: string }; price: number; brief: string
  answers: { label: string; value: string }[]; references: { url: string }[]
  client: OrderPerson; artist: OrderPerson
  artist_note: string | null; delivery: { url: string | null; note: string | null } | null
  created_at: string; updated_at: string
}
export type NewOrder = { artist_id: number; kind_id: string; brief: string; answers: { field_id: string; value: string }[]; reference_file_ids: string[] }
export type OrderAction = 'accept' | 'refuse' | 'start' | 'deliver' | 'cancel'
export type ActionBody = { note?: string; file_id?: string }

export const EMPTY_SETTINGS: OrderSettings = { enabled: false, intro: '', kinds: [], fields: [], allow_references: true }

export interface OrdersBackend {
  available(): Promise<boolean>
  artistSettings(artistId: number): Promise<OrderSettings | null>
  mySettings(): Promise<OrderSettings>
  saveSettings(s: OrderSettings): Promise<OrderSettings>
  list(role: 'client' | 'artist'): Promise<Order[]>
  get(id: string | number): Promise<Order>
  create(o: NewOrder): Promise<Order>
  act(id: string | number, action: OrderAction, body?: ActionBody): Promise<Order>
  invoice(id: string | number): Promise<{ invoice_url: string }>
}

const real: OrdersBackend = {
  available: () => req<{ enabled: boolean }>('/orders/capabilities').then(r => !!r.enabled).catch(() => false),
  artistSettings: id => req<OrderSettings>(`/artists/${id}/orders/settings`).catch(() => null),
  mySettings: () => req<OrderSettings>('/orders/settings'),
  saveSettings: s => req<OrderSettings>('/orders/settings', 'PUT', s),
  list: role => req<Order[]>(`/orders?role=${role}`),
  get: id => req<Order>(`/orders/${id}`),
  create: o => req<Order>('/orders', 'POST', o),
  act: (id, action, body) => req<Order>(`/orders/${id}/${action}`, 'POST', body ?? {}),
  invoice: id => req<{ invoice_url: string }>(`/orders/${id}/invoice`, 'POST'),
}

/** Aperçu local pour le développement uniquement (VITE_ORDERS_PREVIEW=1 dans web/.env en `npm run dev`). Absent de la version publiée. */
export const PREVIEW: boolean = import.meta.env.DEV && import.meta.env.VITE_ORDERS_PREVIEW === '1'
const impl = (): Promise<OrdersBackend> => (PREVIEW ? import('./ordersPreview').then(m => m.preview) : Promise.resolve(real))
export const ordersApi: OrdersBackend = {
  available: () => impl().then(b => b.available()),
  artistSettings: id => impl().then(b => b.artistSettings(id)),
  mySettings: () => impl().then(b => b.mySettings()),
  saveSettings: s => impl().then(b => b.saveSettings(s)),
  list: role => impl().then(b => b.list(role)),
  get: id => impl().then(b => b.get(id)),
  create: o => impl().then(b => b.create(o)),
  act: (id, a, body) => impl().then(b => b.act(id, a, body)),
  invoice: id => impl().then(b => b.invoice(id)),
}

let probe: Promise<boolean> | null = null
/** Le serveur gère-t-il les commandes ? null tant que la vérification n'est pas terminée. */
export function useOrdersAvailable(): boolean | null {
  const [ok, setOk] = useState<boolean | null>(null)
  useEffect(() => { let live = true; (probe ??= ordersApi.available()).then(v => { if (live) setOk(v) }); return () => { live = false } }, [])
  return ok
}

export const stars = (n: number) => `${n.toLocaleString()} ⭐`

/** Ouvre la fenêtre de paiement Telegram Stars. Le résultat renvoyé par Telegram n'est qu'une indication :
 *  la commande n'est « payée » que lorsque le serveur le dit (voir OrderPay, qui relit la commande). */
export type PayResult = 'paid' | 'cancelled' | 'failed' | 'pending' | 'unsupported'
export function openStarsInvoice(url: string, orderId: string | number): Promise<PayResult> {
  if (PREVIEW && url.startsWith('preview:')) return import('./ordersPreview').then(m => m.preview.simulatePayment(orderId)).then(() => 'paid' as const)
  const w = tg()
  if (!w?.openInvoice) return Promise.resolve('unsupported')
  return new Promise(resolve => { try { w.openInvoice!(url, s => resolve(s)) } catch { resolve('failed') } })
}

/** Rôle de la personne connectée dans une commande (en aperçu, l'identité fictive de l'aperçu est utilisée). */
export function roleOf(o: Order, meId: number | null | undefined): 'client' | 'artist' | null {
  const id = PREVIEW ? 1 : meId
  if (id == null) return null
  return o.client.id === id ? 'client' : o.artist.id === id ? 'artist' : null
}
export const newId = () => (globalThis.crypto?.randomUUID?.() ?? Math.random().toString(36).slice(2) + Date.now().toString(36))
