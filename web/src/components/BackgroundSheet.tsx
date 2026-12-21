import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { BgError, MAX_IMAGES, prepareImage, removeBackground, saveBackground, useBackground } from '../lib/background'
import { BG_EVERY_MAX, BG_EVERY_MIN, DEFAULTS, setSettings, useSettings } from '../lib/settings'
import { useT } from '../i18n'
import { haptic, notifyHaptic } from '../lib/telegram'
import { CloseIcon } from './Icons'
import { BgStack } from './Background'
import { Slider, Switch } from './SettingsControls'
import Portal from './Portal'

/** Un élément du brouillon : une image déjà enregistrée (id) ou une nouvelle, encore en mémoire (blob). */
type Draft = { key: string; id?: string; blob?: Blob; url: string }
const uid = () => Math.random().toString(36).slice(2, 10)

/** Éditeur du fond d'écran (Paramètres > Personnalisation > Fond d'écran).
 *  Tout se règle sur un brouillon avec aperçu en direct ; rien n'est appliqué avant « Appliquer ». */
export default function BackgroundSheet({ onClose }: { onClose: () => void }) {
  const { t } = useT()
  const [s] = useSettings()
  const bg = useBackground()
  const fileRef = useRef<HTMLInputElement>(null)
  const made = useRef<string[]>([]) // adresses temporaires créées ici, libérées à la fermeture
  const [draft, setDraft] = useState<Draft[]>(() => bg.items.map(i => ({ key: i.id, id: i.id, url: i.url })))
  const [slide, setSlide] = useState(s.bgSlide)
  const [every, setEvery] = useState(s.bgEvery)
  const [blurOn, setBlurOn] = useState(s.bgBlurOn)
  const [blur, setBlur] = useState(s.bgBlur)
  const [dim, setDim] = useState(s.bgDim)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const [confirm, setConfirm] = useState(false)
  useEffect(() => () => { made.current.forEach(u => URL.revokeObjectURL(u)) }, [])

  const n = draft.length
  const multi = n > 1
  const has = n > 0
  const sliding = slide && multi
  const dirty = draft.some(d => !d.id) || draft.map(d => d.id).join() !== bg.items.map(i => i.id).join()
    || slide !== s.bgSlide || every !== s.bgEvery || blurOn !== s.bgBlurOn || blur !== s.bgBlur || dim !== s.bgDim
  const errText = (e: unknown) => {
    const code = e instanceof BgError ? e.code : 'read'
    return code === 'type' ? t('st.bg.errType') : code === 'big' ? t('st.bg.errBig', { mb: 25 }) : code === 'store' ? t('st.bg.errStore') : t('st.bg.errRead')
  }

  const pick = () => { haptic(); setErr(''); fileRef.current?.click() }
  const onFiles = async (files: FileList | null) => {
    const list = Array.from(files ?? [])
    if (!list.length) return
    const room = Math.max(0, MAX_IMAGES - n)
    setBusy(true); setErr('')
    const added: Draft[] = []
    let problem = ''
    for (const f of list.slice(0, room)) {
      try {
        const blob = await prepareImage(f)
        const url = URL.createObjectURL(blob)
        made.current.push(url)
        added.push({ key: uid(), blob, url })
      } catch (e) { if (!problem) problem = errText(e) }
    }
    if (list.length > room && !problem) problem = t('st.bg.full', { max: MAX_IMAGES })
    setDraft(d => [...d, ...added]); setErr(problem); setBusy(false)
  }
  const drop = (key: string) => { haptic(); setDraft(d => d.filter(x => x.key !== key)); setErr('') }

  const apply = async () => {
    haptic(); setBusy(true); setErr('')
    try {
      await saveBackground(draft.map(d => ({ id: d.id, blob: d.blob })))
      setSettings({ bgImage: has, bgSlide: slide, bgEvery: every, bgBlurOn: blurOn, bgBlur: blur, bgDim: dim })
      notifyHaptic('success'); onClose()
    } catch (e) { notifyHaptic('error'); setErr(errText(e)); setBusy(false) }
  }
  const restore = async () => {
    haptic(); setBusy(true)
    await removeBackground()
    setSettings({ bgImage: false, bgSlide: DEFAULTS.bgSlide, bgEvery: DEFAULTS.bgEvery, bgBlurOn: DEFAULTS.bgBlurOn, bgBlur: DEFAULTS.bgBlur, bgDim: DEFAULTS.bgDim })
    notifyHaptic('success'); onClose()
  }

  return (
    <Portal>
      <div className="sh-back" onClick={busy || dirty ? undefined : onClose}>
        <div className="sh bgs" role="dialog" aria-modal="true" aria-label={t('st.bg.sheetTitle')} onClick={e => e.stopPropagation()}>
          <div className="bgs-top">
            <header className="sh-head"><h2>{t('st.bg.sheetTitle')}</h2><button className="pn-icon" onClick={onClose} disabled={busy} aria-label={t('common.close')}><CloseIcon /></button></header>
            {/* Aperçu en direct : le flou ne touche que l'image, jamais l'exemple de texte */}
            <div className="bgp-frame" aria-hidden="true" style={{ '--bg-blur': blurOn && has ? `${blur * 0.5}px` : '0px' } as CSSProperties}>
              {has && <BgStack urls={draft.map(d => d.url)} slide={sliding && !s.calm} every={every} />}
              {has && <div className="bgp-dim" style={{ background: `rgba(11, 10, 20, ${dim})` }} />}
              {!has && <span className="bgp-tag">{t('st.bg.previewClassic')}</span>}
            </div>
          </div>

          {/* Hors du bloc épinglé : ce message défile avec la feuille et ne masque plus les réglages */}
          <p className="bgs-hint muted">{t('st.bg.previewHint')}</p>
          {/* Exemple de texte : dans le flux de la feuille (et non posé sur l'aperçu), donc toujours entièrement visible, sans recouvrir l'image ni un autre texte */}
          <div className="bgp-card"><b>{t('st.bg.sampleTitle')}</b><span>{t('st.bg.sampleBody')}</span></div>
          <p className="sh-lead muted">{t('st.bg.lead')}</p>

          {/* 1-2. Choisir ses images, voir et retirer les images sélectionnées */}
          <div className="st-card">
            <button className="st-row" onClick={pick} disabled={busy || n >= MAX_IMAGES}>
              <span className="st-text"><strong>{n ? t('st.bg.add') : t('st.bg.choose')}</strong><span className="muted">{busy ? t('st.bg.processing') : t('st.bg.chooseHint', { max: MAX_IMAGES })}</span></span>
            </button>
            <div className="st-row st-col">
              <span className="st-line"><strong>{t('st.bg.selected')}</strong><span className="st-val">{t('st.bg.selectedCount', { n, max: MAX_IMAGES })}</span></span>
              {has ? (
                <div className="bgs-grid">
                  {draft.map((d, i) => (
                    <div className="bgs-thumb" key={d.key}>
                      <img src={d.url} alt={t('st.bg.imgAlt', { n: i + 1 })} />
                      <button className="bgs-x" onClick={() => drop(d.key)} disabled={busy} aria-label={t('st.bg.removeOne', { n: i + 1 })}>✕</button>
                    </div>
                  ))}
                </div>
              ) : <span className="muted st-sub">{t('st.bg.none')}</span>}
            </div>
            <input ref={fileRef} type="file" accept="image/*" multiple hidden onChange={e => { void onFiles(e.target.files); e.target.value = '' }} />
          </div>

          {/* 3-4. Défilement automatique et durée d'affichage */}
          <div className="st-card">
            <Switch on={sliding} onChange={setSlide} disabled={!multi || busy} title={t('st.bg.slide')} hint={!multi ? t('st.bg.slideNeed') : s.calm ? t('st.bg.slideCalm') : t('st.bg.slideHint')} />
            <Slider title={t('st.bg.every')} value={every} min={BG_EVERY_MIN} max={BG_EVERY_MAX} step={1} onChange={setEvery} disabled={!sliding || busy} fmt={v => t('st.bg.seconds', { n: v })} />
          </div>

          {/* 5-6. Flou du fond d'écran (indépendant du défilement) et lisibilité */}
          <div className="st-card">
            <Switch on={blurOn && has} onChange={setBlurOn} disabled={!has || busy} title={t('st.bg.blurSwitch')} hint={has ? t('st.bg.blurHint') : t('st.bg.needImage')} />
            <Slider title={t('st.bg.blur')} value={blur} min={1} max={16} step={1} onChange={setBlur} disabled={!(blurOn && has) || busy} fmt={v => `${v} px`} />
            <Slider title={t('st.bg.dim')} value={dim} min={0.3} max={0.85} step={0.01} onChange={setDim} disabled={!has || busy} fmt={v => `${Math.round(v * 100)} %`} />
          </div>

          {err && <p className="sh-err" role="alert">{err}</p>}

          {/* 8. Appliquer / Annuler */}
          <div className="st-actions">
            <button className="st-btn st-btn-ghost" onClick={onClose} disabled={busy}>{t('common.cancel')}</button>
            <button className="st-btn" onClick={() => void apply()} disabled={busy || !dirty}>{t('common.apply')}</button>
          </div>

          {/* 9. Restaurer le fond par défaut */}
          <div className="st-card">
            {confirm ? (
              <div className="st-row st-col">
                <strong>{t('st.bg.restoreConfirm')}</strong>
                <span className="st-actions">
                  <button className="st-btn st-btn-ghost" onClick={() => setConfirm(false)} disabled={busy}>{t('common.cancel')}</button>
                  <button className="st-btn st-btn-danger" onClick={() => void restore()} disabled={busy}>{t('st.bg.restoreBtn')}</button>
                </span>
              </div>
            ) : (
              <button className="st-row" onClick={() => setConfirm(true)} disabled={busy || !(bg.items.length > 0 || s.bgImage)}>
                <span className="st-text"><strong>{t('st.bg.restore')}</strong><span className="muted">{t('st.bg.restoreHint')}</span></span>
              </button>
            )}
          </div>
        </div>
      </div>
    </Portal>
  )
}
