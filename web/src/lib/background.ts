import { useSyncExternalStore } from 'react'
import { getSettings } from './settings'

/** Images de fond choisies par l'utilisateur dans la galerie de son appareil (une ou plusieurs).
 *  Elles sont réduites puis stockées localement (IndexedDB) : rien n'est envoyé au serveur, et le localStorage ne reçoit jamais d'image.
 *  Le réglage `bgImage` (settings) dit seulement si elles sont utilisées ; les réglages de défilement et de flou vivent aussi dans settings.
 *
 *  Dans la base : `img:<id>` = une image (Blob), `order` = la liste ordonnée des identifiants.
 *  `custom` est l'ancienne image unique (avant les images multiples) : elle est reprise automatiquement au démarrage. */

const DB_NAME = 'artgram-bg'
const STORE = 'files'
const LEGACY_KEY = 'custom'
const ORDER_KEY = 'order'
const imgKey = (id: string) => `img:${id}`
export const MAX_SOURCE_MB = 25
export const MAX_IMAGES = 8
const MAX_SIDE = 1920

export class BgError extends Error { constructor(public code: 'type' | 'big' | 'read' | 'store') { super(code) } }

export type BgItem = { id: string; url: string }
type State = { items: BgItem[]; ready: boolean }
let state: State = { items: [], ready: false }
const subs = new Set<() => void>()
const commit = (next: State) => { state = next; subs.forEach(f => f()) }

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') return reject(new Error('no idb'))
    const r = indexedDB.open(DB_NAME, 1)
    r.onupgradeneeded = () => { r.result.createObjectStore(STORE) }
    r.onsuccess = () => resolve(r.result)
    r.onerror = () => reject(r.error)
  })
}
async function run<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await openDb()
  try {
    return await new Promise<T>((resolve, reject) => {
      const req = fn(db.transaction(STORE, mode).objectStore(STORE))
      req.onsuccess = () => resolve(req.result)
      req.onerror = () => reject(req.error)
    })
  } finally { db.close() }
}
const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7)

/** À appeler une fois au démarrage : recharge les images enregistrées, s'il y en a. */
export async function initBackground() {
  try {
    let order = await run<string[] | undefined>('readonly', s => s.get(ORDER_KEY))
    if (!order) {
      // Reprise de l'ancienne image unique
      const legacy = await run<Blob | undefined>('readonly', s => s.get(LEGACY_KEY))
      order = []
      if (legacy) {
        await run('readwrite', s => s.put(legacy, imgKey('legacy')))
        order = ['legacy']
        await run('readwrite', s => s.put(order, ORDER_KEY))
        await run('readwrite', s => s.delete(LEGACY_KEY))
      }
    }
    const items: BgItem[] = []
    for (const id of order) {
      const blob = await run<Blob | undefined>('readonly', s => s.get(imgKey(id)))
      if (blob) items.push({ id, url: URL.createObjectURL(blob) })
    }
    commit({ items, ready: true })
  } catch { commit({ items: [], ready: true }) }
}

/** Vérifie l'image choisie et la réduit (taille max 1920 px, JPEG) pour rester légère sur mobile, sans la déformer. */
export async function prepareImage(file: File): Promise<Blob> {
  if (!file.type.startsWith('image/')) throw new BgError('type')
  if (file.size > MAX_SOURCE_MB * 1024 * 1024) throw new BgError('big')
  try {
    let bmp: ImageBitmap | HTMLImageElement
    if (typeof createImageBitmap === 'function') {
      try { bmp = await createImageBitmap(file, { imageOrientation: 'from-image' }) } catch { bmp = await createImageBitmap(file) }
    } else {
      bmp = await new Promise<HTMLImageElement>((resolve, reject) => {
        const u = URL.createObjectURL(file); const img = new Image()
        img.onload = () => { URL.revokeObjectURL(u); resolve(img) }
        img.onerror = () => { URL.revokeObjectURL(u); reject(new Error('img')) }
        img.src = u
      })
    }
    const w = 'naturalWidth' in bmp ? bmp.naturalWidth : bmp.width
    const h = 'naturalHeight' in bmp ? bmp.naturalHeight : bmp.height
    if (!w || !h) throw new Error('empty')
    const k = Math.min(1, MAX_SIDE / Math.max(w, h))
    const canvas = document.createElement('canvas')
    canvas.width = Math.round(w * k); canvas.height = Math.round(h * k)
    const ctx = canvas.getContext('2d')
    if (!ctx) throw new Error('ctx')
    ctx.drawImage(bmp, 0, 0, canvas.width, canvas.height)
    if ('close' in bmp) bmp.close()
    return await new Promise<Blob>((resolve, reject) => canvas.toBlob(b => (b ? resolve(b) : reject(new Error('blob'))), 'image/jpeg', 0.86))
  } catch (e) { if (e instanceof BgError) throw e; throw new BgError('read') }
}

/** Un choix de l'éditeur : une image déjà enregistrée (id) ou une nouvelle (blob). */
export type BgChoice = { id?: string; blob?: Blob }

/** Enregistre exactement ces images, dans cet ordre (les images absentes de la liste sont supprimées). Ne touche pas aux réglages. */
export async function saveBackground(choices: BgChoice[]) {
  const kept = new Map(state.items.map(i => [i.id, i]))
  const next: BgItem[] = []
  const order: string[] = []
  try {
    for (const c of choices.slice(0, MAX_IMAGES)) {
      if (c.id && kept.has(c.id)) { next.push(kept.get(c.id)!); order.push(c.id); continue }
      if (!c.blob) continue
      const id = newId()
      await run('readwrite', s => s.put(c.blob!, imgKey(id)))
      next.push({ id, url: URL.createObjectURL(c.blob) }); order.push(id)
    }
    await run('readwrite', s => s.put(order, ORDER_KEY))
    for (const old of state.items) if (!order.includes(old.id)) await run('readwrite', s => s.delete(imgKey(old.id))).catch(() => {})
  } catch {
    next.forEach(i => { if (!kept.has(i.id)) URL.revokeObjectURL(i.url) })
    throw new BgError('store')
  }
  for (const old of state.items) if (!order.includes(old.id)) URL.revokeObjectURL(old.url)
  commit({ items: next, ready: true })
}

/** Supprime toutes les images personnelles (retour au fond classique). Les réglages sont remis à zéro par l'appelant. */
export async function removeBackground() {
  try {
    for (const old of state.items) await run('readwrite', s => s.delete(imgKey(old.id)))
    await run('readwrite', s => s.put([], ORDER_KEY))
  } catch { /* rien à supprimer ou stockage indisponible */ }
  state.items.forEach(i => URL.revokeObjectURL(i.url))
  commit({ items: [], ready: true })
}

export const hasBackgroundImage = () => state.items.length > 0 && getSettings().bgImage
const subscribe = (f: () => void) => { subs.add(f); return () => { subs.delete(f) } }
export const useBackground = () => useSyncExternalStore(subscribe, () => state, () => state)
