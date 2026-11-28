import { useEffect, useState } from 'react'
export const demoImage = (hue: number) => {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 260"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="hsl(${hue},80%,62%)"/><stop offset="1" stop-color="hsl(${(hue + 60) % 360},70%,22%)"/></linearGradient></defs><rect width="200" height="260" fill="url(#g)"/><circle cx="100" cy="105" r="42" fill="#fdf9f6" opacity=".85"/><path d="M30 260c10-70 50-90 70-90s60 20 70 90z" fill="#0b0a14" opacity=".55"/></svg>`
  return 'data:image/svg+xml;utf8,' + encodeURIComponent(svg)
}

type Props = { src?: string; hue: number; ratio?: string; round?: number; className?: string }
export default function Art({ src, hue, ratio = '4/5', round = 16, className = '' }: Props) {
  return <img className={'art ' + className} src={src ?? demoImage(hue)} alt="" style={{ aspectRatio: ratio, borderRadius: round }} />
}

// Avatar : photo de profil Telegram si disponible, sinon l'initiale du nom sur une couleur stable
export function Avatar({ src, name, className = '' }: { src?: string | null; name?: string | null; className?: string }) {
  const [failed, setFailed] = useState(false)
  useEffect(() => setFailed(false), [src])
  if (src && !failed) return <img className={'art avatar ' + className} src={src} alt="" referrerPolicy="no-referrer" loading="lazy" onError={() => setFailed(true)} style={{ aspectRatio: '1', borderRadius: 999 }} />
  const label = (name ?? '').replace(/^@/, '').trim()
  let h = 0
  for (const c of label) h = (h * 31 + c.charCodeAt(0)) % 360
  return <span className={'avatar avatar-ph ' + className} style={{ background: `hsl(${h},55%,38%)` }} aria-hidden>{(label[0] ?? '?').toUpperCase()}</span>
}
