import { useEffect, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { BG, useBgPrefs, type Section } from '../background'

const DELAY = 8000

// Fond d'écran : « poésie » sur les pages Écrits, « dessin » partout ailleurs.
export default function Background() {
  const { pathname } = useLocation()
  const section: Section = pathname.startsWith('/ecrits') ? 'poesie' : 'dessin'
  const prefs = useBgPrefs()
  const fixed = prefs[section]
  const list = BG[section]
  const [tick, setTick] = useState(0)

  useEffect(() => {
    if (fixed !== null || list.length < 2) return
    const t = setInterval(() => setTick(n => n + 1), DELAY)
    return () => clearInterval(t)
  }, [fixed, list.length, section])

  const active = fixed ?? tick % list.length
  return (
    <div className="bg" aria-hidden="true">
      {list.map((src, i) => (
        <div key={src} className={'bg-img' + (i === active ? ' on' : '')} style={{ backgroundImage: `url('${src}')` }} />
      ))}
    </div>
  )
}
