import type { CSSProperties } from 'react'
import type { Theme } from '../api'

export const FONT_STACKS: Record<string, string> = {
  serif: "Lora, Georgia, 'Times New Roman', serif",
  elegant: "'Playfair Display', 'Palatino Linotype', Palatino, serif",
  sans: "Inter, system-ui, -apple-system, 'Segoe UI', sans-serif",
  hand: "Caveat, 'Segoe Script', 'Bradley Hand', cursive",
  mono: "'Courier New', ui-monospace, monospace",
}

export const FALLBACK_THEME: Theme = { bg: '#0f0c1d', fg: '#f3eefc', accent: '#a855f7', font: 'serif', align: 'center' }

/** Couleurs, police et alignement choisis par l'auteur pour un livre, un poème ou un texte. */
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
