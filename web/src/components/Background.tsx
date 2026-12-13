import { useEffect, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { BG, type Section } from '../data/app'
import { useSettings } from '../lib/settings'

// Fond d'écran : images « poésie » sur les pages d'écrits, « dessin » partout ailleurs.
export default function Background() {
  const { pathname } = useLocation()
  const [s] = useSettings()
  const section: Section = pathname.startsWith('/ecrit') ? 'poesie' : 'dessin'
  const list = BG[section]
  const pick = section === 'poesie' ? s.bgPickPoesie : s.bgPickDessin
  const fixed = pick >= 0 && pick < list.length ? pick : null
  const [tick, setTick] = useState(0)

  useEffect(() => {
    if (!s.bg || fixed !== null || list.length < 2) return
    const t = setInterval(() => setTick(n => n + 1), s.bgEvery * 1000)
    return () => clearInterval(t)
  }, [s.bg, fixed, list.length, s.bgEvery, section])

  if (!s.bg) return <div className="bg" aria-hidden="true" />
  const active = fixed ?? tick % list.length
  return (
    <div className="bg" aria-hidden="true">
      {list.map((src, i) => <div key={src} className={'bg-img' + (i === active ? ' on' : '')} style={{ backgroundImage: `url('${src}')` }} />)}
    </div>
  )
}
