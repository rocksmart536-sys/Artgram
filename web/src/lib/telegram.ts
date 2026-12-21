import { hapticsEnabled } from './settings'

type TgWebApp = {
  initData: string
  ready(): void
  expand(): void
  openLink?(url: string): void
  openTelegramLink?(url: string): void
  downloadFile?(params: { url: string; file_name: string }, callback?: (accepted: boolean) => void): void
  initDataUnsafe?: { user?: { language_code?: string } }
  openInvoice?(url: string, callback?: (status: 'paid' | 'cancelled' | 'failed' | 'pending') => void): void
  setHeaderColor?(color: string): void
  setBackgroundColor?(color: string): void
  HapticFeedback?: {
    impactOccurred(style: 'light' | 'medium' | 'heavy'): void
    notificationOccurred?(type: 'success' | 'error' | 'warning'): void
  }
}
declare global { interface Window { Telegram?: { WebApp?: TgWebApp } } }

export const tg = () => window.Telegram?.WebApp

/** À appeler une fois au démarrage. Sans effet hors de Telegram (navigateur normal). */
export function initTelegram() {
  const w = tg()
  w?.ready()
  w?.expand()
  w?.setHeaderColor?.('#0e0e12')
  w?.setBackgroundColor?.('#0e0e12')
}

export const haptic = () => { if (hapticsEnabled()) tg()?.HapticFeedback?.impactOccurred('light') }
export const notifyHaptic = (type: 'success' | 'error') => { if (hapticsEnabled()) tg()?.HapticFeedback?.notificationOccurred?.(type) }

/** Ouvre un lien externe : dans Telegram, openLink ouvre le navigateur ; ailleurs, un nouvel onglet. */
export function openExternal(url: string) {
  const w = tg()
  if (w?.openLink) w.openLink(url); else window.open(url, '_blank', 'noopener,noreferrer')
}
export function openBot(url: string) {
  const w = tg()
  if (w?.openTelegramLink) w.openTelegramLink(url); else window.open(url, '_blank', 'noopener,noreferrer')
}
/** Ouvre ou télécharge un fichier hébergé par l'API. */
export function openFile(url: string, download = false) {
  openExternal(location.origin + url + (download ? '?download=1' : ''))
}
