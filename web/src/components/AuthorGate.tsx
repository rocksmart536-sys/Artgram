import type { ReactNode } from 'react'
import type { Sector } from '../api'
import { useMe } from '../lib/me'
import { usePanels } from '../lib/panels'
import PageHead from './PageHead'

const WHAT: Record<Sector | 'any', string> = {
  drawing: 'des dessins et des mangas',
  writing: 'des livres, des poèmes et des textes',
  any: 'des œuvres et des tutos',
}

/** Réserve une page aux auteurs : un lecteur voit comment le devenir (ou comment ajouter le secteur manquant). */
export default function AuthorGate({ sector, title, children }: { sector: Sector | 'any'; title: string; children: ReactNode }) {
  const { me, loaded, can } = useMe()
  const { becomeAuthor } = usePanels()
  if (!loaded) return <><PageHead title={title} back /><p className="empty">Chargement…</p></>
  if (can(sector)) return <>{children}</>
  const adding = !!me?.is_author
  return (
    <>
      <PageHead title={title} back />
      <div className="empty big">
        <h2>{adding ? 'Secteur non activé' : 'Réservé aux auteurs'}</h2>
        <p>{adding ? `Ajoute ce secteur à ton compte pour publier ${WHAT[sector]}.` : `Ton compte est un compte lecteur. Deviens auteur pour publier ${WHAT[sector]}.`}</p>
        <button className="btn" onClick={() => becomeAuthor(sector === 'any' ? [] : [sector])}>{adding ? 'Ajouter ce secteur' : 'Devenir auteur'}</button>
      </div>
    </>
  )
}
