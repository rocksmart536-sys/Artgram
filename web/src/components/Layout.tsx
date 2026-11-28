import { NavLink, Outlet, Link } from 'react-router-dom'
const tabs: [string, string, string][] = [['/', '⌂', 'Accueil'], ['/artistes', '✎', 'Artistes'], ['/ecrits', '📖', 'Écrits'], ['/tutoriels', '▤', 'Tutos'], ['/profil', '☺', 'Profil']]
const Item = ([to, ic, label]: [string, string, string]) => (
  <NavLink key={to} to={to} end={to === '/'} className={({ isActive }) => 'nav-item' + (isActive ? ' on' : '')}>
    <span>{ic}</span><small>{label}</small>
  </NavLink>
)
export default function Layout() {
  return (
    <div className="app">
      <main className="page"><Outlet /></main>
      <nav className="bottom-nav">
        {tabs.slice(0, 2).map(Item)}
        <Link to="/publier" className="publish" aria-label="Publier">+</Link>
        {tabs.slice(2).map(Item)}
      </nav>
    </div>
  )
}
