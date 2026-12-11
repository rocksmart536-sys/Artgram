import { Link, useNavigate } from 'react-router-dom'
import type { ReactNode } from 'react'
export default function TopBar({ title, back, right, profile }: { title: string; back?: boolean; right?: ReactNode; profile?: boolean }) {
  const nav = useNavigate()
  return (
    <header className="topbar">
      {back && <button className="icon" aria-label="Retour" onClick={() => nav(-1)}>‹</button>}
      <h1>{title}</h1>
      <div className="grow" />
      {right}
      {(profile ?? !back) && <Link to="/profil" className="icon" aria-label="Profil">☺</Link>}
    </header>
  )
}
