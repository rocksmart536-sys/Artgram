import type { ReactNode } from 'react'
import type { Sector } from '../api'
import { useMe } from '../lib/me'
import { usePanels } from '../lib/panels'
import PageHead from './PageHead'
import { useT, type Key } from '../i18n'

const WHAT: Record<Sector | 'any', Key> = { drawing: 'gate.drawing', writing: 'gate.writing', any: 'gate.any' }

/** Réserve une page aux auteurs : un lecteur voit comment le devenir (ou comment ajouter le secteur manquant). */
export default function AuthorGate({ sector, title, children }: { sector: Sector | 'any'; title: string; children: ReactNode }) {
  const { t } = useT()
  const { me, loaded, can } = useMe()
  const { becomeAuthor } = usePanels()
  if (!loaded) return <><PageHead title={title} back /><p className="empty">{t('common.loading')}</p></>
  if (can(sector)) return <>{children}</>
  const adding = !!me?.is_author
  return (
    <>
      <PageHead title={title} back />
      <div className="empty big">
        <h2>{adding ? t('gate.notEnabled') : t('gate.authorsOnly')}</h2>
        <p>{t(adding ? 'gate.addText' : 'gate.readerText', { what: t(WHAT[sector]) })}</p>
        <button className="btn" onClick={() => becomeAuthor(sector === 'any' ? [] : [sector])}>{adding ? t('gate.addBtn') : t('nav.becomeAuthor')}</button>
      </div>
    </>
  )
}
