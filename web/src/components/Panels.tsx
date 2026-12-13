import { useNavigate } from 'react-router-dom'
import { usePanels } from '../lib/panels'
import SettingsScreen from './SettingsScreen'
import NotificationsPanel from './NotificationsPanel'
import SupportSheet from './SupportSheet'
import TermsScreen from './TermsScreen'
import Portal from './Portal'
import Tour from './Tour'

/** Les écrans plein format ouverts par-dessus l'app (un seul à la fois, sauf le service et les règles depuis les paramètres). */
export default function Panels() {
  const { panel, close, authorFor, open, becomeAuthor } = usePanels()
  const nav = useNavigate()
  return (
    <>
      {panel === 'settings' && <Portal><SettingsScreen onClose={close} /></Portal>}
      {panel === 'notifs' && <Portal><NotificationsPanel onClose={close} /></Portal>}
      {panel === 'support' && <Portal><SupportSheet onClose={() => open('settings')} /></Portal>}
      {panel === 'tour' && <Portal><Tour onDone={author => { if (author) becomeAuthor(); else open('settings') }} /></Portal>}
      {panel === 'rules' && <TermsScreen mode="read" onClose={() => open('settings')} />}
      {panel === 'author' && <TermsScreen mode="become" preset={authorFor} onClose={close} onOpenStudio={() => { close(); nav('/studio') }} />}
    </>
  )
}
