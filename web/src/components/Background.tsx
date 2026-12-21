import { useEffect, useRef, useState } from 'react'
import { useSettings } from '../lib/settings'
import { useBackground } from '../lib/background'

/** Charge et décode l'image suivante avant de l'afficher : le fondu ne démarre jamais sur du vide. */
const preload = (url: string) => new Promise<void>(resolve => {
  const img = new Image()
  img.src = url
  if (typeof img.decode === 'function') img.decode().then(() => resolve(), () => resolve())
  else { img.onload = () => resolve(); img.onerror = () => resolve() }
})

type Pos = { cur: number; prev: number | null; seq: number }

/** Les images de fond (une seule, ou un diaporama avec fondu enchaîné).
 *  Le flou (variable CSS --bg-blur) s'applique à ce bloc seulement : jamais au reste de l'interface.
 *  Sert aussi à l'aperçu de l'éditeur, qui fixe sa propre valeur de --bg-blur. */
export function BgStack({ urls, slide, every }: { urls: string[]; slide: boolean; every: number }) {
  const n = urls.length
  const [pos, setPos] = useState<Pos>({ cur: 0, prev: null, seq: 0 })
  const key = urls.join('|')
  const cur = useRef(0)
  const active = slide && n > 1
  cur.current = pos.cur

  useEffect(() => { setPos({ cur: 0, prev: null, seq: 0 }) }, [key])
  useEffect(() => {
    if (!active) { setPos(p => (p.cur === 0 && p.prev === null ? p : { cur: 0, prev: null, seq: 0 })); return }
    let stop = false
    const id = window.setInterval(() => {
      if (document.hidden) return
      const next = (cur.current + 1) % n
      void preload(urls[next]).then(() => { if (!stop) setPos(p => ({ cur: next, prev: p.cur, seq: p.seq + 1 })) })
    }, every * 1000)
    return () => { stop = true; window.clearInterval(id) }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active, key, every])

  if (!n) return null
  const at = Math.min(pos.cur, n - 1)
  return (
    <div className="bg-stack">
      {pos.prev !== null && pos.prev < n && <div key="prev" className="bg-img" style={{ backgroundImage: `url('${urls[pos.prev]}')` }} />}
      <div key={`cur${pos.seq}`} className={'bg-img' + (pos.seq > 0 ? ' fade' : '')} style={{ backgroundImage: `url('${urls[at]}')` }} />
    </div>
  )
}

/** Fond de l'application : par défaut, le fond uni du thème Artgram.
 *  Si l'utilisateur a choisi ses propres images (Paramètres > Personnalisation > Fond d'écran), elles sont affichées en « cover » (jamais déformées),
 *  assombries pour garder le texte lisible, avec défilement et flou facultatifs. */
export default function Background() {
  const [s] = useSettings()
  const { items } = useBackground()
  const custom = s.bgImage && items.length > 0
  return (
    <div className={'bg' + (custom ? ' has-img' : '')} aria-hidden="true">
      {custom && <BgStack urls={items.map(i => i.url)} slide={s.bgSlide && !s.calm} every={s.bgEvery} />}
    </div>
  )
}
