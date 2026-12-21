import { useEffect } from 'react'
import { toLocalInput } from '../lib/format'
import { useT } from '../i18n'

export type PublishMode = 'now' | 'schedule' | 'draft'

/** Choix de publication d'un chapitre : maintenant, programmé (un par jour…) ou brouillon. */
export default function Publishing({ mode, at, onMode, onAt }: { mode: PublishMode; at: string; onMode: (m: PublishMode) => void; onAt: (v: string) => void }) {
  const { t } = useT()
  // Date proposée à l'ouverture de « Programmer » : demain à la même heure
  useEffect(() => { if (mode === 'schedule' && !at) onAt(toLocalInput(new Date(Date.now() + 86_400_000))) }, [mode, at, onAt])
  const opts: [PublishMode, string, string][] = [['now', t('pub.now'), t('pub.nowHint')], ['schedule', t('pub.schedule'), t('pub.scheduleHint')], ['draft', t('pub.draft'), t('pub.draftHint')]]
  return (
    <section className="publishing">
      <p className="pad"><b>{t('pub.title')}</b></p>
      <div className="st-picks cols">
        {opts.map(([m, label, h]) => (
          <button key={m} type="button" className={'st-pick' + (mode === m ? ' on' : '')} aria-pressed={mode === m} onClick={() => onMode(m)}>
            <strong>{label}</strong><span>{h}</span>
          </button>
        ))}
      </div>
      {mode === 'schedule' && (
        <label className="when">
          <small className="muted">{t('pub.notify')}</small>
          <input type="datetime-local" className="field" value={at} min={toLocalInput(new Date())} onChange={e => onAt(e.target.value)} />
        </label>
      )}
    </section>
  )
}
