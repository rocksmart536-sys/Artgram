import { NavLink, Link } from 'react-router-dom'
import { haptic } from '../lib/telegram'
import { useMe } from '../lib/me'
import { usePanels } from '../lib/panels'
import { HomeIcon, HubIcon, ReadIcon, TutoIcon, ProfileIcon, PlusIcon } from './Icons'

const tabs = [
  { to: '/', label: 'Accueil', icon: <HomeIcon /> },
  { to: '/hub', label: 'Hub', icon: <HubIcon /> },
  { to: '/lire', label: 'Lire', icon: <ReadIcon /> },
  { to: '/tutos', label: 'Tutos', icon: <TutoIcon /> },
  { to: '/profil', label: 'Profil', icon: <ProfileIcon /> },
]

/** Barre du bas. Le « + » ouvre le studio des auteurs ; un lecteur est invité à devenir auteur. */
export default function Navigation() {
  const { me } = useMe()
  const { becomeAuthor } = usePanels()
  const item = (t: (typeof tabs)[number]) => (
    <NavLink key={t.to} to={t.to} end={t.to === '/'} onClick={haptic} className={({ isActive }) => 'nav-item' + (isActive ? ' on' : '')}>
      {t.icon}<small>{t.label}</small>
    </NavLink>
  )
  return (
    <nav className="bottom-nav" aria-label="Navigation principale">
      {tabs.slice(0, 2).map(item)}
      {me && !me.is_author
        ? <button className="publish" aria-label="Devenir auteur" onClick={() => { haptic(); becomeAuthor() }}><PlusIcon size={28} /></button>
        : <Link to="/studio" className="publish" aria-label="Mon studio" onClick={haptic}><PlusIcon size={28} /></Link>}
      {tabs.slice(2).map(item)}
    </nav>
  )
}
