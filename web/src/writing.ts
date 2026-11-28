import type { CSSProperties } from 'react'
import { useCallback, useEffect, useState } from 'react'
import type { Theme } from './api'

export const FONT_STACKS: Record<string, string> = {
  serif: "Lora, Georgia, 'Times New Roman', serif",
  elegant: "'Playfair Display', 'Palatino Linotype', Palatino, serif",
  sans: "Inter, system-ui, -apple-system, 'Segoe UI', sans-serif",
  hand: "Caveat, 'Segoe Script', 'Bradley Hand', cursive",
  mono: "'Courier New', ui-monospace, monospace",
}

export const FALLBACK_THEME: Theme = { bg: '#0f0c1d', fg: '#f3eefc', accent: '#a855f7', font: 'serif', align: 'center' }

export function themeStyle(t: Theme | undefined): CSSProperties {
  const th = t && t.bg ? t : FALLBACK_THEME
  return {
    background: th.bg2 ? `linear-gradient(160deg, ${th.bg}, ${th.bg2})` : th.bg,
    color: th.fg,
    fontFamily: FONT_STACKS[th.font] ?? FONT_STACKS.serif,
    textAlign: th.align,
    ['--accent' as string]: th.accent,
  }
}

export const kindLabel = { poem: 'Poème', text: 'Texte', book: 'Livre' } as const
export const mb = (n: number) => (n / 1024 / 1024).toFixed(1).replace('.', ',') + ' Mo'

export function timeAgo(iso: string) {
  const s = (Date.now() - new Date(iso).getTime()) / 1000
  if (s < 60) return 'à l’instant'
  if (s < 3600) return `il y a ${Math.floor(s / 60)} min`
  if (s < 86400) return `il y a ${Math.floor(s / 3600)} h`
  if (s < 86400 * 7) return `il y a ${Math.floor(s / 86400)} j`
  return new Date(iso).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' })
}

// Chargement asynchrone simple
export function useLoad<T>(fn: () => Promise<T>, deps: unknown[]) {
  const [data, setData] = useState<T | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const run = useCallback(() => {
    setLoading(true)
    fn().then(d => { setData(d); setError(null) }).catch(e => setError(e.message ?? 'Erreur')).finally(() => setLoading(false))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps)
  useEffect(() => { run() }, [run])
  return { data, setData, error, loading, reload: run }
}
