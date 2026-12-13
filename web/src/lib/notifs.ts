import { useEffect, useSyncExternalStore } from 'react'
import { api, type Notif, type NotifPrefs } from '../api'

type State = { list: Notif[]; unread: number }
let state: State = { list: [], unread: 0 }
const subs = new Set<() => void>()
const commit = (next: State) => { state = next; subs.forEach(f => f()) }

/** Recharge la liste depuis le serveur. Si l'API est injoignable, on garde ce qui est affiché. */
export async function refreshNotifs() {
  try { const r = await api.notifications(); commit({ list: r.items, unread: r.unread }) } catch { /* hors connexion : prochain passage */ }
}

/** Marque une notification comme lue (tout de suite à l'écran, puis sur le serveur). */
export function markRead(id: string) {
  const n = state.list.find(x => x.id === id)
  if (!n || n.read) return
  commit({ list: state.list.map(x => (x.id === id ? { ...x, read: true } : x)), unread: Math.max(0, state.unread - 1) })
  void api.markRead([id]).catch(() => {})
}
export function markAllRead() {
  commit({ list: state.list.map(x => (x.read ? x : { ...x, read: true })), unread: 0 })
  void api.markRead().catch(() => {})
}
export function clearNotifs() {
  commit({ list: [], unread: 0 })
  void api.clearNotifications().catch(() => {})
}

const subscribe = (f: () => void) => { subs.add(f); return () => { subs.delete(f) } }
export const useNotifs = (): State => useSyncExternalStore(subscribe, () => state, () => state)

/** Actualise les notifications à l'ouverture, toutes les 45 s, et dès que l'app revient au premier plan. */
export function useNotifPolling() {
  useEffect(() => {
    void refreshNotifs()
    const tick = () => document.visibilityState === 'visible' && void refreshNotifs()
    const id = window.setInterval(tick, 45_000)
    document.addEventListener('visibilitychange', tick)
    return () => { window.clearInterval(id); document.removeEventListener('visibilitychange', tick) }
  }, [])
}

type PrefsState = { prefs: NotifPrefs | null; error: boolean }
let prefsState: PrefsState = { prefs: null, error: false }
const prefSubs = new Set<() => void>()
const subscribePrefs = (f: () => void) => { prefSubs.add(f); return () => { prefSubs.delete(f) } }
const setPrefsState = (next: PrefsState) => { prefsState = next; prefSubs.forEach(f => f()) }

/** Choix de notifications (enregistrés sur le serveur). `prefs` vaut null tant qu'ils ne sont pas chargés. */
export function useNotifPrefs(): PrefsState & { update: (patch: Partial<NotifPrefs>) => void } {
  const st = useSyncExternalStore(subscribePrefs, () => prefsState, () => prefsState)
  useEffect(() => {
    if (prefsState.prefs) return
    api.notifPrefs().then(p => setPrefsState({ prefs: p, error: false })).catch(() => setPrefsState({ prefs: null, error: true }))
  }, [])
  const update = (patch: Partial<NotifPrefs>) => {
    const before = prefsState.prefs
    if (!before) return
    setPrefsState({ prefs: { ...before, ...patch }, error: false })
    api.setNotifPrefs(patch).then(p => setPrefsState({ prefs: p, error: false })).catch(() => setPrefsState({ prefs: before, error: true }))
  }
  return { ...st, update }
}
