import { Link } from 'react-router-dom'
import { haptic } from '../lib/telegram'
import { useMe } from '../lib/me'
import { usePanels } from '../lib/panels'
import { useT } from '../i18n'
import { PlusIcon } from './Icons'
import Portal from './Portal'

/** Bouton « + » flottant de l'accueil : fixé en bas à droite de l'écran, au-dessus de la barre du bas, toujours visible pendant le défilement.
 *  Il ouvre le studio des auteurs (dessins, livres, poèmes, tutoriels…) ; un lecteur est invité à devenir auteur.
 *  Rendu dans <body> (Portal) pour rester indépendant de la barre de navigation et de la mise en page de la page. */
export default function PublishFab() {
  const { me } = useMe()
  const { t } = useT()
  const { becomeAuthor } = usePanels()
  return (
    <Portal>
      {me && !me.is_author
        ? <button className="fab" aria-label={t('nav.becomeAuthor')} onClick={() => { haptic(); becomeAuthor() }}><PlusIcon size={28} /></button>
        : <Link to="/studio" className="fab" aria-label={t('nav.studio')} onClick={haptic}><PlusIcon size={28} /></Link>}
    </Portal>
  )
}
