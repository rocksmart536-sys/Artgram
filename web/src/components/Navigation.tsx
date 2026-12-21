import { NavLink } from 'react-router-dom'
import { haptic } from '../lib/telegram'
import { useT, type Key } from '../i18n'
import { HomeIcon, HubIcon, ReadIcon, TutoIcon, ProfileIcon } from './Icons'

const tabs: { to: string; label: Key; icon: JSX.Element }[] = [
  { to: '/', label: 'nav.home', icon: <HomeIcon /> },
  { to: '/hub', label: 'nav.hub', icon: <HubIcon /> },
  { to: '/lire', label: 'nav.read', icon: <ReadIcon /> },
  { to: '/tutos', label: 'nav.tutos', icon: <TutoIcon /> },
  { to: '/profil', label: 'nav.profile', icon: <ProfileIcon /> },
]

/** Barre du bas : les cinq onglets. Le bouton « + » est désormais flottant sur l'accueil (voir PublishFab). */
export default function Navigation() {
  const { t } = useT()
  const item = (tab: (typeof tabs)[number]) => (
    <NavLink key={tab.to} to={tab.to} end={tab.to === '/'} onClick={haptic} className={({ isActive }) => 'nav-item' + (isActive ? ' on' : '')}>
      {tab.icon}<small>{t(tab.label)}</small>
    </NavLink>
  )
  return (
    <nav className="bottom-nav" aria-label={t('nav.main')}>
      {tabs.map(item)}
    </nav>
  )
}
