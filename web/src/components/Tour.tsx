import { useState } from 'react'
import { haptic } from '../lib/telegram'
import { useT, type Key } from '../i18n'

const ICONS = ['logo', '📖', '✍️', '🎨', '🎓', '👤']
const SLIDES = ICONS.map((icon, k) => ({ icon, title: `tour.${k + 1}.title` as Key, text: `tour.${k + 1}.text` as Key }))

/** Présentation de l'application, en quelques écrans : à quoi sert Artgram et ce qu'on peut y faire. */
export default function Tour({ onDone }: { onDone: (becomeAuthor: boolean) => void }) {
  const { t } = useT()
  const [i, setI] = useState(0)
  const last = i === SLIDES.length - 1
  const s = SLIDES[i]
  const go = (n: number) => { haptic(); setI(Math.max(0, Math.min(SLIDES.length - 1, n))) }
  return (
    <div className="wl" role="dialog" aria-modal="true" aria-labelledby="tour-title">
      <div className="wl-card tour">
        {!last && <button className="tour-skip" onClick={() => { haptic(); onDone(false) }}>{t('tour.skip')}</button>}
        <div className="tour-art" aria-hidden="true">{s.icon === 'logo' ? <img src="/logo.png" alt="" /> : <span>{s.icon}</span>}</div>
        <h2 id="tour-title">{t(s.title)}</h2>
        <p className="tour-text">{t(s.text)}</p>
        <div className="tour-dots" role="tablist" aria-label={t('tour.steps')}>
          {SLIDES.map((x, k) => <button key={x.icon} role="tab" aria-selected={k === i} aria-label={t('tour.step', { n: k + 1 })} className={k === i ? 'on' : ''} onClick={() => go(k)} />)}
        </div>
        {last ? (
          <div className="tour-actions">
            <button className="st-btn st-btn-primary" onClick={() => { haptic(); onDone(false) }} autoFocus>{t('tour.discover')}</button>
            <button className="st-btn st-btn-ghost" onClick={() => { haptic(); onDone(true) }}>{t('nav.becomeAuthor')}</button>
          </div>
        ) : (
          <div className="tour-actions">
            <button className="st-btn st-btn-primary" onClick={() => go(i + 1)} autoFocus>{t('tour.next')}</button>
            {i > 0 && <button className="st-btn st-btn-ghost" onClick={() => go(i - 1)}>{t('common.back')}</button>}
          </div>
        )}
      </div>
    </div>
  )
}
