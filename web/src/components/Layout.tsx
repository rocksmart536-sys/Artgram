import { Outlet } from 'react-router-dom'
import Background from './Background'
import TopBar from './TopBar'
import Navigation from './Navigation'
import Panels from './Panels'
import WelcomeGate from './WelcomeGate'
import DeepLink from './DeepLink'
import { useNotifPolling } from '../lib/notifs'

export default function Layout() {
  useNotifPolling()
  return (
    <div className="app">
      <Background />
      <DeepLink />
      <TopBar />
      <main className="page"><Outlet /></main>
      <Navigation />
      <WelcomeGate />
      <Panels />
    </div>
  )
}
