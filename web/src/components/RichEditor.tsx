import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { RichText, countWords, readingMinutes } from '../lib/richtext'
import { haptic } from '../lib/telegram'

type Props = { value: string; onChange: (v: string) => void; max: number; placeholder?: string; fontSize?: number; style?: CSSProperties }

/** Éditeur de texte pour écrire un chapitre directement dans l'app : barre de mise en forme, aperçu lecteur, compteur de mots. */
export default function RichEditor({ value, onChange, max, placeholder, fontSize = 18, style }: Props) {
  const ref = useRef<HTMLTextAreaElement>(null)
  const [mode, setMode] = useState<'write' | 'preview'>('write')

  // la zone de texte grandit avec le texte : on écrit comme sur une page, sans défiler dans un petit cadre
  useEffect(() => {
    const el = ref.current
    if (!el || mode !== 'write') return
    el.style.height = 'auto'
    el.style.height = Math.max(340, el.scrollHeight) + 'px'
  }, [value, mode])

  const edit = (fn: (text: string, a: number, b: number) => { text: string; a: number; b: number }) => {
    const el = ref.current
    if (!el) return
    haptic()
    const r = fn(value, el.selectionStart, el.selectionEnd)
    if (r.text.length > max) return
    onChange(r.text)
    requestAnimationFrame(() => { el.focus(); el.setSelectionRange(r.a, r.b) })
  }

  // **gras** / *italique* autour de la sélection (ou texte d'exemple)
  const wrap = (mark: string, sample: string) => edit((t, a, b) => {
    const sel = t.slice(a, b) || sample
    return { text: t.slice(0, a) + mark + sel + mark + t.slice(b), a: a + mark.length, b: a + mark.length + sel.length }
  })
  // préfixe de ligne (# titre, > citation…) sur les lignes sélectionnées ; un second clic l'enlève
  const prefix = (pre: string) => edit((t, a, b) => {
    const start = t.lastIndexOf('\n', a - 1) + 1
    let end = t.indexOf('\n', b); if (end < 0) end = t.length
    const lines = t.slice(start, end).split('\n')
    const strip = (l: string) => l.replace(/^(# |## |> |:: )/, '')
    const all = lines.every(l => l.startsWith(pre))
    const next = lines.map(l => (all ? strip(l) : pre + strip(l))).join('\n')
    return { text: t.slice(0, start) + next + t.slice(end), a: start, b: start + next.length }
  })
  const rule = () => edit((t, a) => {
    const ins = (a > 0 && t[a - 1] !== '\n' ? '\n' : '') + '---\n'
    return { text: t.slice(0, a) + ins + t.slice(a), a: a + ins.length, b: a + ins.length }
  })

  const tools: { label: string; title: string; run: () => void; cls?: string }[] = [
    { label: 'T', title: 'Titre', run: () => prefix('# '), cls: 'ed-h1' },
    { label: 'T', title: 'Sous-titre', run: () => prefix('## '), cls: 'ed-h2' },
    { label: 'B', title: 'Gras', run: () => wrap('**', 'texte'), cls: 'ed-b' },
    { label: 'I', title: 'Italique', run: () => wrap('*', 'texte'), cls: 'ed-i' },
    { label: '❝', title: 'Citation', run: () => prefix('> ') },
    { label: '≡', title: 'Centrer', run: () => prefix(':: ') },
    { label: '―', title: 'Séparateur', run: rule },
  ]

  return (
    <div className="ed">
      <div className="ed-bar">
        <div className="ed-tools" role="toolbar" aria-label="Mise en forme">
          {tools.map(t => <button key={t.title} type="button" className={'ed-tool ' + (t.cls ?? '')} title={t.title} aria-label={t.title} disabled={mode !== 'write'} onMouseDown={e => e.preventDefault()} onClick={t.run}>{t.label}</button>)}
        </div>
        <div className="ed-modes" role="tablist">
          <button type="button" role="tab" aria-selected={mode === 'write'} className={mode === 'write' ? 'on' : ''} onClick={() => setMode('write')}>Écrire</button>
          <button type="button" role="tab" aria-selected={mode === 'preview'} className={mode === 'preview' ? 'on' : ''} onClick={() => setMode('preview')}>Aperçu</button>
        </div>
      </div>
      {mode === 'write' ? (
        <textarea ref={ref} className="ed-area" style={{ fontSize, ...style }} value={value} maxLength={max} placeholder={placeholder ?? 'Commence à écrire ton chapitre…'} spellCheck onChange={e => onChange(e.target.value)} />
      ) : (
        <div className="ed-preview" style={style}>{value.trim() ? <RichText text={value} fontSize={fontSize} /> : <p className="muted">Rien à afficher pour l’instant.</p>}</div>
      )}
      <div className="ed-foot">
        <span>{countWords(value).toLocaleString('fr-FR')} mots</span><span>·</span>
        <span>{value.length.toLocaleString('fr-FR')} / {max.toLocaleString('fr-FR')} caractères</span><span>·</span>
        <span>~{readingMinutes(value)} min de lecture</span>
      </div>
      <details className="ed-help"><summary>Aide à la mise en forme</summary>
        <p><code># </code>titre · <code>## </code>sous-titre · <code>&gt; </code>citation · <code>:: </code>texte centré · <code>---</code> séparateur · <code>**gras**</code> · <code>*italique*</code>. Une ligne vide ajoute un espace.</p>
      </details>
    </div>
  )
}
