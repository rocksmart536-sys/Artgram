import { useEffect, useRef, useState, type ReactNode } from 'react'
import { useT } from '../i18n'
import { cachedTranslation, TARGET_LANGS, translateLong, useTranslationAvailable } from '../lib/translate'
import { haptic } from '../lib/telegram'

/** Enveloppe un texte littéraire : bouton « Traduire », choix de la langue, « Voir l'original ».
 *  `children` reçoit le texte à afficher (original ou traduit) ; le texte publié par l'auteur n'est jamais modifié. */
export default function Translatable({ id, text, children }: { id: string; text: string; children: (shown: string) => ReactNode }) {
  const { t, lang } = useT()
  const available = useTranslationAvailable()
  const [panel, setPanel] = useState(false)
  const [target, setTarget] = useState(lang)
  const [result, setResult] = useState<{ lang: string; text: string } | null>(null)
  const [showing, setShowing] = useState<'original' | 'translated'>('original')
  const [progress, setProgress] = useState<[number, number] | null>(null)
  const [err, setErr] = useState('')
  const signal = useRef({ cancelled: false })
  useEffect(() => { signal.current = { cancelled: false }; return () => { signal.current.cancelled = true } }, [id])
  // Autre texte (chapitre suivant…) : on repart de l'original
  useEffect(() => { setResult(null); setShowing('original'); setPanel(false); setErr(''); setProgress(null) }, [id])

  const run = async () => {
    haptic(); setErr('')
    const hit = cachedTranslation(id, text, target)
    if (hit) { setResult({ lang: target, text: hit }); setShowing('translated'); return }
    signal.current = { cancelled: false }
    setProgress([0, 1])
    try {
      const out = await translateLong(id, text, target, (i, n) => setProgress([i, n]), signal.current)
      setResult({ lang: target, text: out }); setShowing('translated'); setPanel(false)
    } catch (e) { if ((e as Error).message !== 'cancelled') setErr(t('tr.error', { msg: (e as Error).message })) } finally { setProgress(null) }
  }
  const stop = () => { signal.current.cancelled = true; setProgress(null) }
  const langName = (c: string) => TARGET_LANGS.find(l => l[0] === c)?.[1] ?? c
  const shown = showing === 'translated' && result ? result.text : text
  const busy = progress !== null

  return (
    <>
      <div className="tl-bar">
        {result ? (
          <>
            <span className="chip soon">{t('tr.chip', { lang: langName(result.lang) })}</span>
            <button type="button" className="link" onClick={() => setShowing(showing === 'original' ? 'translated' : 'original')}>{showing === 'original' ? t('tr.showTranslation') : t('tr.original')}</button>
            <button type="button" className="link" onClick={() => setPanel(!panel)}>{t('tr.translate')}</button>
          </>
        ) : <button type="button" className="btn sm dark" aria-expanded={panel} onClick={() => setPanel(!panel)}>🌐 {t('tr.translate')}</button>}
      </div>
      {panel && (
        <div className="tl-panel">
          {available === false ? (
            <div className="od-note" role="status"><b>🌐 {t('tr.unavailableTitle')}</b><p>{t('tr.unavailableBody')}</p></div>
          ) : (
            <>
              <label className="tl-pick">{t('tr.into')}
                <select className="field" value={target} disabled={busy} onChange={e => setTarget(e.target.value as typeof lang)}>
                  {TARGET_LANGS.map(([c, l]) => <option key={c} value={c}>{l}</option>)}
                </select>
              </label>
              {busy ? (
                <div className="tl-progress" role="status"><span>{t('tr.working', { i: Math.min(progress![0] + 1, progress![1]), n: progress![1] })}</span><button type="button" className="link" onClick={stop}>{t('tr.cancel')}</button></div>
              ) : <button type="button" className="btn sm" disabled={available === null} onClick={() => void run()}>{t('tr.translate')}</button>}
              {err && <p className="err" role="alert">{err}</p>}
            </>
          )}
        </div>
      )}
      {showing === 'translated' && result && <p className="tl-notice muted">{t('tr.notice')}</p>}
      {children(shown)}
    </>
  )
}
