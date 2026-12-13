import { useNavigate } from 'react-router-dom'
import type { ReactNode } from 'react'

/** En-tête d'une page : titre, bouton retour et action à droite. */
export default function PageHead({ title, back, right }: { title: string; back?: boolean; right?: ReactNode }) {
  const nav = useNavigate()
  return (
    <header className="page-head">
      {back && <button className="icon" aria-label="Retour" onClick={() => (window.history.length > 1 ? nav(-1) : nav('/'))}>‹</button>}
      <h1>{title}</h1>
      <div className="grow" />
      {right}
    </header>
  )
}
