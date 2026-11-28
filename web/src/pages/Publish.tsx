import { Link } from 'react-router-dom'
import TopBar from '../components/TopBar'

export default function Publish() {
  return (
    <>
      <TopBar title="Publier" back />
      <Link to="/nouvelle-publication" className="card choice"><span className="plus">🎨</span><div><b>Un dessin, une œuvre</b><small className="muted block">Dessin, calligraphie, peinture, graffiti…</small></div></Link>
      <Link to="/ecrits/nouveau?type=poem" className="card choice"><span className="plus">✒</span><div><b>Un poème</b><small className="muted block">Avec vos couleurs et votre police</small></div></Link>
      <Link to="/ecrits/nouveau?type=text" className="card choice"><span className="plus">✎</span><div><b>Un texte</b><small className="muted block">Nouvelle, slam, écrit libre</small></div></Link>
      <Link to="/ecrits/nouveau?type=book" className="card choice"><span className="plus">📖</span><div><b>Un livre</b><small className="muted block">Couverture, chapitres, PDF jusqu’à 20 Mo</small></div></Link>
    </>
  )
}
