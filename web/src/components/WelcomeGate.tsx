import { api } from '../api'
import { useMe } from '../lib/me'
import { haptic } from '../lib/telegram'
import Portal from './Portal'

/** Petit message de bienvenue, affiché une seule fois : à la première ouverture de l'app. */
export default function WelcomeGate() {
  const { me, setMe } = useMe()
  if (!me || me.welcomed) return null
  const close = () => { haptic(); setMe({ ...me, welcomed: true }); void api.markWelcomed().catch(() => {}) }
  return (
    <Portal>
      <div className="wl" role="dialog" aria-modal="true" aria-labelledby="wl-title">
        <div className="wl-card">
          <img className="wl-logo" src="/logo.png" alt="" />
          <h2 id="wl-title">Bienvenue sur Artgram 🎨</h2>
          <p className="muted">Mangas, dessins, livres, poèmes et tutos : tout est ici, gratuitement.</p>
          <ul className="wl-list">
            <li><span aria-hidden="true">📖</span> Lis des mangas et des livres, chapitre après chapitre</li>
            <li><span aria-hidden="true">🔔</span> Sois prévenu à chaque nouveau chapitre</li>
            <li><span aria-hidden="true">❤️</span> Like, commente et suis tes auteurs préférés</li>
            <li><span aria-hidden="true">✍️</span> Deviens auteur pour publier tes œuvres</li>
          </ul>
          <button className="st-btn st-btn-primary" onClick={close} autoFocus>C’est parti</button>
        </div>
      </div>
    </Portal>
  )
}
