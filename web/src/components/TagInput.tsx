import { useState } from 'react'
import { useT } from '../i18n'

/** Saisie de tags façon Wattpad : on tape un mot, Entrée ou virgule l'ajoute. */
export default function TagInput({ value, onChange, max }: { value: string[]; onChange: (v: string[]) => void; max: number }) {
  const { t: tr } = useT()
  const [text, setText] = useState('')
  const add = (raw: string) => {
    const t = raw.toLowerCase().replace(/^#+/, '').replace(/[^\p{L}\p{N}_-]+/gu, '').slice(0, 30)
    if (t && !value.includes(t) && value.length < max) onChange([...value, t])
    setText('')
  }
  return (
    <div>
      <div className="taginput">
        {value.map(t => <button key={t} type="button" className="tag" onClick={() => onChange(value.filter(x => x !== t))} aria-label={tr('tag.remove', { t })}>#{t} ✕</button>)}
        {value.length < max && (
          <input value={text} placeholder={value.length ? tr('tag.add') : tr('tag.example')} maxLength={32}
            onChange={e => { const v = e.target.value; if (v.endsWith(',') || v.endsWith(' ')) add(v); else setText(v) }}
            onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); add(text) } else if (e.key === 'Backspace' && !text && value.length) onChange(value.slice(0, -1)) }}
            onBlur={() => text && add(text)} />
        )}
      </div>
      <p className="hint">{tr('tag.count', { n: value.length, max })}</p>
    </div>
  )
}
