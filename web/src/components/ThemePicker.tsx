import type { Meta, Theme } from '../api'
import { themeStyle } from '../lib/theme'
import { useT } from '../i18n'

type Props = { meta: Meta; value: Theme; onChange: (t: Theme) => void; title: string; sample: string }

export default function ThemePicker({ meta, value, onChange, title, sample }: Props) {
  const { t } = useT()
  const set = (p: Partial<Theme>) => onChange({ ...value, ...p, preset: undefined })
  const labels: Record<string, string> = { left: t('theme.left'), center: t('theme.center'), right: t('theme.right') }
  return (
    <section className="themepicker">
      <p className="pad"><b>{t('theme.title')}</b></p>
      <div className="presets">
        {meta.presets.map(p => (
          <button key={p.key} type="button" aria-label={p.label} aria-pressed={value.preset === p.key}
            className={'preset' + (value.preset === p.key ? ' on' : '')}
            style={themeStyle(p)} onClick={() => onChange({ bg: p.bg, bg2: p.bg2, fg: p.fg, accent: p.accent, font: p.font, align: p.align, preset: p.key })}>
            <span style={{ color: p.accent }}>Aa</span><small>{p.label}</small>
          </button>
        ))}
      </div>
      <div className="colors">
        <label>{t('theme.bg')}<input type="color" value={value.bg} onChange={e => set({ bg: e.target.value })} /></label>
        <label>{t('theme.text')}<input type="color" value={value.fg} onChange={e => set({ fg: e.target.value })} /></label>
        <label>{t('theme.accent')}<input type="color" value={value.accent} onChange={e => set({ accent: e.target.value })} /></label>
        <label>{t('theme.gradient')}
          <input type="color" value={value.bg2 ?? value.bg} onChange={e => set({ bg2: e.target.value })} />
        </label>
        {value.bg2 && <button type="button" className="link" onClick={() => set({ bg2: undefined })}>{t('theme.removeGradient')}</button>}
      </div>
      <div className="tabs">
        {meta.fonts.map(f => <button key={f.key} type="button" className={'tab' + (value.font === f.key ? ' on' : '')} onClick={() => set({ font: f.key })}>{f.label}</button>)}
      </div>
      <div className="tabs">
        {meta.aligns.map(a => <button key={a} type="button" className={'tab' + (value.align === a ? ' on' : '')} onClick={() => set({ align: a as Theme['align'] })}>{labels[a]}</button>)}
      </div>
      <div className="themed-preview" style={themeStyle(value)}>
        <h3 style={{ color: value.accent }}>{title || t('theme.sampleTitle')}</h3>
        <p>{sample.trim().slice(0, 240) || t('theme.sampleText')}</p>
      </div>
    </section>
  )
}
