import { useNavigate } from 'react-router-dom'
import type { ReactNode } from 'react'
import { useT } from '../i18n'

/** En-tête d'une page : titre, bouton retour et action à droite. */
export default function PageHead({ title, back, right }: { title: string; back?: boolean; right?: ReactNode }) {
  const nav = useNavigate()
  const { t } = useT()
  return (
    <header className="page-head">
      {back && <button className="icon" aria-label={t('common.back')} onClick={() => (window.history.length > 1 ? nav(-1) : nav('/'))}>‹</button>}
      <h1>{title}</h1>
      <div className="grow" />
      {right}
    </header>
  )
}
