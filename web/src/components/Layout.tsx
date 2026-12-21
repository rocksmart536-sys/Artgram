import { Outlet } from 'react-router-dom'
import Background from './Background'
import TopBar from './TopBar'
import Navigation from './Navigation'
import Panels from './Panels'
import WelcomeGate from './WelcomeGate'
import DeepLink from './DeepLink'
import { useNotifPolling } from '../lib/notifs'
import { useT } from '../i18n'

export default function Layout() {
  useNotifPolling()
  const { lang } = useT()
  return (
    <div className="app">
      <Background />
      <DeepLink />
      <TopBar />
      {/* key : changer de langue réaffiche la page courante dans la nouvelle langue */}
      <main className="page" key={lang}><Outlet /></main>
      <Navigation />
      <WelcomeGate />
      <Panels />
    </div>
  )
}
