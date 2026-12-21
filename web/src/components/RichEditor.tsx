import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { RichText, countWords, readingMinutes } from '../lib/richtext'
import { haptic } from '../lib/telegram'
import { useT, localeOf } from '../i18n'

type Props = { value: string; onChange: (v: string) => void; max: number; placeholder?: string; fontSize?: number; style?: CSSProperties }

/** Éditeur de texte pour écrire un chapitre directement dans l'app : barre de mise en forme, aperçu lecteur, compteur de mots. */
export default function RichEditor({ value, onChange, max, placeholder, fontSize = 18, style }: Props) {
  const { t, lang } = useT()
  const loc = localeOf(lang)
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
  const wrap = (mark: string, sample: string) => edit((txt, a, b) => {
    const sel = txt.slice(a, b) || sample
    return { text: txt.slice(0, a) + mark + sel + mark + txt.slice(b), a: a + mark.length, b: a + mark.length + sel.length }
  })
  // préfixe de ligne (# titre, > citation…) sur les lignes sélectionnées ; un second clic l'enlève
  const prefix = (pre: string) => edit((txt, a, b) => {
    const start = txt.lastIndexOf('\n', a - 1) + 1
    let end = txt.indexOf('\n', b); if (end < 0) end = txt.length
    const lines = txt.slice(start, end).split('\n')
    const strip = (l: string) => l.replace(/^(# |## |> |:: )/, '')
    const all = lines.every(l => l.startsWith(pre))
    const next = lines.map(l => (all ? strip(l) : pre + strip(l))).join('\n')
    return { text: txt.slice(0, start) + next + txt.slice(end), a: start, b: start + next.length }
  })
  const rule = () => edit((txt, a) => {
    const ins = (a > 0 && txt[a - 1] !== '\n' ? '\n' : '') + '---\n'
    return { text: txt.slice(0, a) + ins + txt.slice(a), a: a + ins.length, b: a + ins.length }
  })

  const tools: { label: string; title: string; run: () => void; cls?: string }[] = [
    { label: 'T', title: t('ed.title'), run: () => prefix('# '), cls: 'ed-h1' },
    { label: 'T', title: t('ed.subtitle'), run: () => prefix('## '), cls: 'ed-h2' },
    { label: 'B', title: t('ed.bold'), run: () => wrap('**', t('ed.sample')), cls: 'ed-b' },
    { label: 'I', title: t('ed.italic'), run: () => wrap('*', t('ed.sample')), cls: 'ed-i' },
    { label: '❝', title: t('ed.quote'), run: () => prefix('> ') },
    { label: '≡', title: t('ed.center'), run: () => prefix(':: ') },
    { label: '―', title: t('ed.rule'), run: rule },
  ]

  return (
    <div className="ed">
      <div className="ed-bar">
        <div className="ed-tools" role="toolbar" aria-label={t('ed.toolbar')}>
          {tools.map(tool => <button key={tool.cls ?? tool.label + tool.title} type="button" className={'ed-tool ' + (tool.cls ?? '')} title={tool.title} aria-label={tool.title} disabled={mode !== 'write'} onMouseDown={e => e.preventDefault()} onClick={tool.run}>{tool.label}</button>)}
        </div>
        <div className="ed-modes" role="tablist">
          <button type="button" role="tab" aria-selected={mode === 'write'} className={mode === 'write' ? 'on' : ''} onClick={() => setMode('write')}>{t('ed.write')}</button>
          <button type="button" role="tab" aria-selected={mode === 'preview'} className={mode === 'preview' ? 'on' : ''} onClick={() => setMode('preview')}>{t('ed.preview')}</button>
        </div>
      </div>
      {mode === 'write' ? (
        <textarea ref={ref} className="ed-area" style={{ fontSize, ...style }} value={value} maxLength={max} placeholder={placeholder ?? t('ed.placeholder')} spellCheck onChange={e => onChange(e.target.value)} />
      ) : (
        <div className="ed-preview" style={style}>{value.trim() ? <RichText text={value} fontSize={fontSize} /> : <p className="muted">{t('ed.nothing')}</p>}</div>
      )}
      <div className="ed-foot">
        <span>{t('ed.words', { n: countWords(value).toLocaleString(loc) })}</span><span>·</span>
        <span>{t('ed.chars', { n: value.length.toLocaleString(loc), max: max.toLocaleString(loc) })}</span><span>·</span>
        <span>{t('ed.minutes', { n: readingMinutes(value) })}</span>
      </div>
      <details className="ed-help"><summary>{t('ed.help')}</summary>
        <p><code># </code>{t('ed.helpTitle')} · <code>## </code>{t('ed.helpSub')} · <code>&gt; </code>{t('ed.helpQuote')} · <code>:: </code>{t('ed.helpCenter')} · <code>---</code> {t('ed.helpRule')} · <code>**{t('ed.helpBold')}**</code> · <code>*{t('ed.helpItalic')}*</code>. {t('ed.helpBlank')}</p>
      </details>
    </div>
  )
}
