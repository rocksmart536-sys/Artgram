import type { CSSProperties } from 'react'
import { haptic } from '../lib/telegram'

/** Contrôles communs des écrans de réglages (interrupteur, curseur). */
export function Switch({ on, onChange, title, hint, disabled }: { on: boolean; onChange: (v: boolean) => void; title: string; hint?: string; disabled?: boolean }) {
  return (
    <button className="st-row" role="switch" aria-checked={on} disabled={disabled} onClick={() => { haptic(); onChange(!on) }}>
      <span className="st-text"><strong>{title}</strong>{hint && <span className="muted">{hint}</span>}</span>
      <span className={`ab-switch ${on ? 'on' : ''}`} aria-hidden="true"><i /></span>
    </button>
  )
}

export function Slider({ title, value, min, max, step, onChange, fmt, disabled, hint }: { title: string; value: number; min: number; max: number; step: number; onChange: (v: number) => void; fmt: (v: number) => string; disabled?: boolean; hint?: string }) {
  const pct = ((value - min) / (max - min)) * 100
  return (
    <div className="st-row st-col" aria-disabled={disabled || undefined}>
      <span className="st-line"><strong>{title}</strong><span className="st-val">{fmt(value)}</span></span>
      <input className="st-range" type="range" min={min} max={max} step={step} value={value} disabled={disabled} aria-label={title} style={{ '--p': `${pct}%` } as CSSProperties} onChange={e => onChange(Number(e.target.value))} />
      {hint && <span className="muted st-sub">{hint}</span>}
    </div>
  )
}
