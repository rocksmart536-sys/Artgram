import { api } from '../api'
import { useMe } from '../lib/me'
import { usePanels } from '../lib/panels'
import Portal from './Portal'
import Tour from './Tour'

/** À la toute première ouverture : présentation de l'application (une seule fois par compte). */
export default function WelcomeGate() {
  const { me, setMe } = useMe()
  const { becomeAuthor } = usePanels()
  if (!me || me.welcomed) return null
  const done = (author: boolean) => {
    setMe({ ...me, welcomed: true })
    void api.markWelcomed().catch(() => {})
    if (author) becomeAuthor()
  }
  return <Portal><Tour onDone={done} /></Portal>
}
