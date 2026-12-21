import { useEffect, useState } from 'react'
import { api, type Sector } from '../api'
import { useMe } from '../lib/me'
import { notifyHaptic } from '../lib/telegram'
import { APP_RULES, AUTHOR_RULES, SECTORS, TERMS_VERSION, type RuleSection } from '../data/terms'
import { AUTHOR_RULES_EN, APP_RULES_EN, SECTORS_EN } from '../data/terms.en'
import { useT } from '../i18n'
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
  const { t, lang } = useT()
  const authorRules = lang === 'en' ? AUTHOR_RULES_EN : AUTHOR_RULES
  const appRules = lang === 'en' ? APP_RULES_EN : APP_RULES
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
      setError(e instanceof Error ? e.message : t('terms.error'))
    } finally { setSaving(false) }
  }

  const adding = have.length > 0
  const title = mode === 'become' ? (adding ? t('terms.addSector') : t('terms.become')) : t('terms.title')

  return (
    <Portal>
      <div className="terms" role="dialog" aria-modal="true" aria-label={title}>
        <div className="terms-scroll">
          <div className="terms-inner">
            <header className="terms-head">
              <button className="icon-btn" onClick={onClose} aria-label={t('terms.close')}>✕</button>
              <h2>{title}</h2>
            </header>

            {done ? (
              <div className="terms-done">
                <div className="terms-done-badge" aria-hidden="true">✎</div>
                <h3>{t('terms.welcome')}</h3>
                <p className="muted">{t('terms.ready')}</p>
                <button className="terms-btn" onClick={onOpenStudio ?? onClose}>{t('terms.openStudio')}</button>
                {onOpenStudio && <button className="terms-link" onClick={onClose}>{t('terms.later')}</button>}
              </div>
            ) : mode === 'become' ? (
              <>
                <p className="terms-lead">{t('terms.lead')}</p>
                <div className="st-picks" role="group" aria-label={t('terms.sectors')}>
                  {SECTORS.map(s => {
                    const owned = have.includes(s.id)
                    const on = sectors.includes(s.id)
                    return (
                      <button key={s.id} className={'st-pick' + (on ? ' on' : '')} aria-pressed={on} disabled={owned} onClick={() => toggle(s.id)}>
                        <strong>{lang === 'en' ? SECTORS_EN[s.id].title : s.title}{owned ? t('terms.owned') : ''}</strong>
                        <span>{lang === 'en' ? SECTORS_EN[s.id].hint : s.hint}</span>
                      </button>
                    )
                  })}
                </div>
                <p className="terms-note">{t('terms.tutosNote')}</p>
                <h2 className="terms-sub">{t('terms.authorRules')}</h2>
                <Rules sections={authorRules} />
                <h2 className="terms-sub">{t('terms.appRules')}</h2>
                <Rules sections={appRules} />
              </>
            ) : (
              <>
                <h2 className="terms-sub">{t('terms.everyone')}</h2>
                <Rules sections={appRules} />
                <h2 className="terms-sub">{t('terms.authors')}</h2>
                <Rules sections={authorRules} />
              </>
            )}
          </div>
        </div>

        {mode === 'become' && !done && (
          <footer className="terms-foot">
            <div className="terms-foot-inner">
              <label className="terms-check">
                <input type="checkbox" checked={accepted} onChange={e => setAccepted(e.target.checked)} />
                <span>{t('terms.accept')}</span>
              </label>
              {error && <p className="sheet-error" role="alert">{error}</p>}
              <button className="terms-btn" disabled={!accepted || saving || !added.length} onClick={confirm}>
                {saving ? t('terms.wait') : adding ? t('terms.addBtn') : t('terms.become')}
              </button>
            </div>
          </footer>
        )}
      </div>
    </Portal>
  )
}
