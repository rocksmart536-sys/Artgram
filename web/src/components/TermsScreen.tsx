import { useEffect, useState } from 'react'
import { api, type Sector } from '../api'
import { useMe } from '../lib/me'
import { notifyHaptic } from '../lib/telegram'
import { APP_RULES, AUTHOR_RULES, SECTORS, TERMS_VERSION, type RuleSection } from '../data/terms'
import Portal from './Portal'

function Rules({ sections }: { sections: RuleSection[] }) {
  return (
    <>
      {sections.map(s => (
        <section key={s.title} className="terms-card">
          <h3>{s.title}</h3>
          <ul>{s.items.map(i => <li key={i}>{i}</li>)}</ul>
        </section>
      ))}
    </>
  )
}

type Props = {
  /** « become » : choix du secteur + conditions + acceptation. « read » : lecture seule (conditions d’utilisation). */
  mode: 'become' | 'read'
  onClose: () => void
  /** Secteurs à cocher au départ (ex. celui qu’on veut ajouter). */
  preset?: Sector[]
  onOpenStudio?: () => void
}

/** Écran plein format : devenir auteur, ou conditions d'utilisation en lecture seule. */
export default function TermsScreen({ mode, onClose, preset = [], onOpenStudio }: Props) {
  const { me, setMe } = useMe()
  const have: Sector[] = [me?.author_drawing && 'drawing', me?.author_writing && 'writing'].filter(Boolean) as Sector[]
  const [sectors, setSectors] = useState<Sector[]>(preset.length ? preset : have)
  const [accepted, setAccepted] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [done, setDone] = useState(false)

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  const toggle = (s: Sector) => { if (!have.includes(s)) setSectors(x => (x.includes(s) ? x.filter(y => y !== s) : [...x, s])) }
  const added = sectors.filter(s => !have.includes(s))

  const confirm = async () => {
    setSaving(true); setError('')
    try {
      setMe(await api.becomeAuthor(sectors, TERMS_VERSION))
      notifyHaptic('success')
      setDone(true)
    } catch (e) {
      notifyHaptic('error')
      setError(e instanceof Error ? e.message : 'Impossible pour le moment. Ouvre l’app depuis Telegram et réessaie.')
    } finally { setSaving(false) }
  }

  const adding = have.length > 0
  const title = mode === 'become' ? (adding ? 'Ajouter un secteur' : 'Devenir auteur') : 'Conditions d’utilisation'

  return (
    <Portal>
      <div className="terms" role="dialog" aria-modal="true" aria-label={title}>
        <div className="terms-scroll">
          <div className="terms-inner">
            <header className="terms-head">
              <button className="icon-btn" onClick={onClose} aria-label="Fermer">✕</button>
              <h2>{title}</h2>
            </header>

            {done ? (
              <div className="terms-done">
                <div className="terms-done-badge" aria-hidden="true">✎</div>
                <h3>Bienvenue parmi les auteurs</h3>
                <p className="muted">Ton compte est prêt. Ton studio t’attend : c’est là que tu publieras tes œuvres.</p>
                <button className="terms-btn" onClick={onOpenStudio ?? onClose}>Accéder à mon studio</button>
                {onOpenStudio && <button className="terms-link" onClick={onClose}>Plus tard</button>}
              </div>
            ) : mode === 'become' ? (
              <>
                <p className="terms-lead">Un compte lecteur lit, aime, commente et suit. Un compte auteur publie en plus ses œuvres. Choisis où tu veux publier.</p>
                <div className="st-picks" role="group" aria-label="Secteurs de publication">
                  {SECTORS.map(s => {
                    const owned = have.includes(s.id)
                    const on = sectors.includes(s.id)
                    return (
                      <button key={s.id} className={'st-pick' + (on ? ' on' : '')} aria-pressed={on} disabled={owned} onClick={() => toggle(s.id)}>
                        <strong>{s.title}{owned ? ' · déjà actif' : ''}</strong>
                        <span>{s.hint}</span>
                      </button>
                    )
                  })}
                </div>
                <p className="terms-note">Les tutoriels sont accessibles dans les deux cas.</p>
                <h2 className="terms-sub">Conditions pour les auteurs</h2>
                <Rules sections={AUTHOR_RULES} />
                <h2 className="terms-sub">Règles de l’application</h2>
                <Rules sections={APP_RULES} />
              </>
            ) : (
              <>
                <h2 className="terms-sub">Pour tout le monde</h2>
                <Rules sections={APP_RULES} />
                <h2 className="terms-sub">Pour les auteurs</h2>
                <Rules sections={AUTHOR_RULES} />
              </>
            )}
          </div>
        </div>

        {mode === 'become' && !done && (
          <footer className="terms-foot">
            <div className="terms-foot-inner">
              <label className="terms-check">
                <input type="checkbox" checked={accepted} onChange={e => setAccepted(e.target.checked)} />
                <span>J’ai lu et j’accepte les conditions et les règles d’utilisation.</span>
              </label>
              {error && <p className="sheet-error" role="alert">{error}</p>}
              <button className="terms-btn" disabled={!accepted || saving || !added.length} onClick={confirm}>
                {saving ? 'Un instant…' : adding ? 'Ajouter ce secteur' : 'Devenir auteur'}
              </button>
            </div>
          </footer>
        )}
      </div>
    </Portal>
  )
}
