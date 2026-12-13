import { Fragment, type ReactNode } from 'react'

/**
 * Mise en forme des chapitres (comme l'éditeur de Wattpad, sans HTML : rien ne peut casser la page).
 *   # Titre          ## Sous-titre        > Citation        :: Texte centré        ---  séparateur
 *   **gras**         *italique*           ligne vide = espace entre paragraphes
 */
export type Block =
  | { type: 'h1' | 'h2' | 'quote' | 'center' | 'p'; text: string }
  | { type: 'hr' }
  | { type: 'gap' }

export function parseBlocks(src: string): Block[] {
  const out: Block[] = []
  for (const raw of src.replace(/\r\n?/g, '\n').split('\n')) {
    const line = raw.trimEnd()
    if (!line.trim()) { if (out.length && out[out.length - 1].type !== 'gap') out.push({ type: 'gap' }); continue }
    if (/^-{3,}$/.test(line.trim())) out.push({ type: 'hr' })
    else if (line.startsWith('## ')) out.push({ type: 'h2', text: line.slice(3) })
    else if (line.startsWith('# ')) out.push({ type: 'h1', text: line.slice(2) })
    else if (line.startsWith('> ')) out.push({ type: 'quote', text: line.slice(2) })
    else if (line.startsWith(':: ')) out.push({ type: 'center', text: line.slice(3) })
    else out.push({ type: 'p', text: line })
  }
  return out
}

/** **gras** et *italique* dans une ligne. */
export function inline(text: string): ReactNode[] {
  const nodes: ReactNode[] = []
  const re = /\*\*(.+?)\*\*|\*(.+?)\*/g
  let last = 0, m: RegExpExecArray | null, i = 0
  while ((m = re.exec(text))) {
    if (m.index > last) nodes.push(text.slice(last, m.index))
    nodes.push(m[1] !== undefined ? <strong key={i++}>{m[1]}</strong> : <em key={i++}>{m[2]}</em>)
    last = m.index + m[0].length
  }
  if (last < text.length) nodes.push(text.slice(last))
  return nodes
}

export function RichText({ text, fontSize }: { text: string; fontSize?: number }) {
  const blocks = parseBlocks(text)
  return (
    <div className="rich" style={fontSize ? { fontSize } : undefined}>
      {blocks.map((b, i) => (
        <Fragment key={i}>
          {b.type === 'h1' ? <h2 className="rich-h1">{inline(b.text)}</h2>
            : b.type === 'h2' ? <h3 className="rich-h2">{inline(b.text)}</h3>
            : b.type === 'quote' ? <blockquote>{inline(b.text)}</blockquote>
            : b.type === 'center' ? <p className="rich-center">{inline(b.text)}</p>
            : b.type === 'hr' ? <hr />
            : b.type === 'gap' ? <div className="rich-gap" />
            : <p>{inline(b.text)}</p>}
        </Fragment>
      ))}
    </div>
  )
}

export const countWords = (t: string) => (t.trim() ? t.trim().split(/\s+/).length : 0)
export const readingMinutes = (t: string) => Math.max(1, Math.round(countWords(t) / 200))
