import { useEffect } from 'react'
import { toLocalInput } from '../lib/format'

export type PublishMode = 'now' | 'schedule' | 'draft'

/** Choix de publication d'un chapitre : maintenant, programmé (un par jour…) ou brouillon. */
export default function Publishing({ mode, at, onMode, onAt }: { mode: PublishMode; at: string; onMode: (m: PublishMode) => void; onAt: (v: string) => void }) {
  // Date proposée à l'ouverture de « Programmer » : demain à la même heure
  useEffect(() => { if (mode === 'schedule' && !at) onAt(toLocalInput(new Date(Date.now() + 86_400_000))) }, [mode, at, onAt])
  const opts: [PublishMode, string, string][] = [['now', 'Publier', 'Tout de suite'], ['schedule', 'Programmer', 'Date de sortie'], ['draft', 'Brouillon', 'Visible par moi seul']]
  return (
    <section className="publishing">
      <p className="pad"><b>Sortie du chapitre</b></p>
      <div className="st-picks cols">
        {opts.map(([m, t, h]) => (
          <button key={m} type="button" className={'st-pick' + (mode === m ? ' on' : '')} aria-pressed={mode === m} onClick={() => onMode(m)}>
            <strong>{t}</strong><span>{h}</span>
          </button>
        ))}
      </div>
      {mode === 'schedule' && (
        <label className="when">
          <small className="muted">Les lecteurs seront prévenus à cette date.</small>
          <input type="datetime-local" className="field" value={at} min={toLocalInput(new Date())} onChange={e => onAt(e.target.value)} />
        </label>
      )}
    </section>
  )
}
