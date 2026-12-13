import { useState } from 'react'
import { haptic } from '../lib/telegram'

const SLIDES = [
  { icon: 'logo', title: 'Bienvenue sur Artgram', text: 'La plateforme des créateurs de manga, de livres et de dessins. Ici, on lit, on publie et on partage.' },
  { icon: '📖', title: 'Lire', text: 'Des mangas et des livres publiés chapitre par chapitre. Ajoute une série à ta bibliothèque : tu es prévenu à chaque nouveau chapitre.' },
  { icon: '✍️', title: 'Publier ses œuvres', text: 'Mangakas : publie tes séries chapitre par chapitre, et programme une sortie par jour si tu veux. Écrivains : écris tes livres directement dans l’app, comme sur Wattpad.' },
  { icon: '🎨', title: 'Le Hub', text: 'Un dessin, un croquis, un poème ? Poste-le dans le Hub : tout le monde peut l’aimer et le commenter.' },
  { icon: '🎓', title: 'Les tutos', text: 'Les auteurs partagent leurs techniques en vidéo : dessiner un visage, colorier, écrire une histoire…' },
  { icon: '👤', title: 'Lecteur ou auteur ?', text: 'Tout le monde peut lire, aimer, commenter et suivre. Pour publier, deviens auteur depuis ton profil : c’est gratuit.' },
]

/** Présentation de l'application, en quelques écrans : à quoi sert Artgram et ce qu'on peut y faire. */
export default function Tour({ onDone }: { onDone: (becomeAuthor: boolean) => void }) {
  const [i, setI] = useState(0)
  const last = i === SLIDES.length - 1
  const s = SLIDES[i]
  const go = (n: number) => { haptic(); setI(Math.max(0, Math.min(SLIDES.length - 1, n))) }
  return (
    <div className="wl" role="dialog" aria-modal="true" aria-labelledby="tour-title">
      <div className="wl-card tour">
        {!last && <button className="tour-skip" onClick={() => { haptic(); onDone(false) }}>Passer</button>}
        <div className="tour-art" aria-hidden="true">{s.icon === 'logo' ? <img src="/logo.png" alt="" /> : <span>{s.icon}</span>}</div>
        <h2 id="tour-title">{s.title}</h2>
        <p className="tour-text">{s.text}</p>
        <div className="tour-dots" role="tablist" aria-label="Étapes">
          {SLIDES.map((x, k) => <button key={x.title} role="tab" aria-selected={k === i} aria-label={`Étape ${k + 1}`} className={k === i ? 'on' : ''} onClick={() => go(k)} />)}
        </div>
        {last ? (
          <div className="tour-actions">
            <button className="st-btn st-btn-primary" onClick={() => { haptic(); onDone(false) }} autoFocus>Découvrir Artgram</button>
            <button className="st-btn st-btn-ghost" onClick={() => { haptic(); onDone(true) }}>Devenir auteur</button>
          </div>
        ) : (
          <div className="tour-actions">
            <button className="st-btn st-btn-primary" onClick={() => go(i + 1)} autoFocus>Suivant</button>
            {i > 0 && <button className="st-btn st-btn-ghost" onClick={() => go(i - 1)}>Retour</button>}
          </div>
        )}
      </div>
    </div>
  )
}
