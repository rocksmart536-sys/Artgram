import { useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { api } from '../api'
import { resetSettings, useSettings } from '../lib/settings'
import { useNotifPrefs } from '../lib/notifs'
import { useMe } from '../lib/me'
import { usePanels } from '../lib/panels'
import { haptic, openBot } from '../lib/telegram'
import { BOT_URL, FAQ_KEYS, VERSION } from '../data/app'
import { useBackground } from '../lib/background'
import { LANGS, useT, type Key } from '../i18n'
import BackgroundSheet from './BackgroundSheet'
import { Slider, Switch } from './SettingsControls'
import { Avatar } from './Art'
import { BackArrow, BellIcon, BookIcon, ChevronIcon, GlobeIcon, HelpIcon, InfoIcon, MailIcon, PaletteIcon, ShieldIcon, UserIcon2 } from './Icons'

function Section_({ icon, title, children }: { icon: ReactNode; title: string; children: ReactNode }) {
  return (
    <section className="st-sec">
      <h2 className="st-h"><span className="st-ico">{icon}</span>{title}</h2>
      <div className="st-card">{children}</div>
    </section>
  )
}

function Row({ title, hint, children, onClick }: { title: string; hint?: string; children?: ReactNode; onClick?: () => void }) {
  const inner = (<><span className="st-text"><strong>{title}</strong>{hint && <span className="muted">{hint}</span>}</span>{children}</>)
  return onClick ? <button className="st-row" onClick={onClick}>{inner}</button> : <div className="st-row">{inner}</div>
}

function Seg<T extends string | number>({ title, value, options, onChange }: { title: string; value: T; options: [T, string][]; onChange: (v: T) => void }) {
  return (
    <div className="st-row st-col">
      <strong>{title}</strong>
      <div className="st-seg" role="radiogroup" aria-label={title}>
        {options.map(([v, l]) => <button key={String(v)} role="radio" aria-checked={value === v} onClick={() => { haptic(); onChange(v) }}>{l}</button>)}
      </div>
    </div>
  )
}

export default function SettingsScreen({ onClose }: { onClose: () => void }) {
  const { t, tn, lang, setLang } = useT()
  const [s, set] = useSettings()
  const { me } = useMe()
  const { open, becomeAuthor } = usePanels()
  const nav = useNavigate()
  const [faq, setFaq] = useState<number | null>(null)
  const [confirm, setConfirm] = useState(false)
  const { prefs, error: prefsError, update } = useNotifPrefs()
  const [test, setTest] = useState<'idle' | 'busy' | 'ok' | 'no' | 'limit'>('idle')
  const bg = useBackground()
  const [bgOpen, setBgOpen] = useState(false)

  const go = (path: string) => { haptic(); onClose(); nav(path) }
  const sendTest = async () => {
    haptic(); setTest('busy')
    try { setTest((await api.testNotification()).sent ? 'ok' : 'no') } catch (e) { setTest(String(e).includes('Trop') ? 'limit' : 'no') }
  }
  const wipe = () => { resetSettings(); window.location.reload() }

  // Fond d'écran personnel : l'éditeur (BackgroundSheet) gère les images, le défilement, le flou et l'aperçu ; ici, seulement un résumé
  const bgOn = s.bgImage && bg.items.length > 0
  const bgSummary = !bgOn ? t('st.bg.hintNone')
    : [tn('st.bg.count', bg.items.length), s.bgSlide && bg.items.length > 1 && t('st.bg.sumSlide'), s.bgBlurOn && t('st.bg.sumBlur')].filter(Boolean).join(' · ')

  const account = !me ? '' : me.is_author
    ? `${t('st.account.author')} · ${[me.author_drawing && t('st.account.drawing'), me.author_writing && t('st.account.writing')].filter(Boolean).join(' + ')}`
    : t('st.account.reader')
  const missing = me?.is_author && !(me.author_drawing && me.author_writing)

  return (
    <div className="st" role="dialog" aria-modal="true" aria-label={t('st.title')}>
      <header className="st-top">
        <button className="pn-icon" onClick={onClose} aria-label={t('common.back')}><BackArrow /></button>
        <h1>{t('st.title')}</h1>
      </header>
      <div className="st-scroll">
        <div className="st-inner">
          {me && (
            <button className="st-me" onClick={() => go('/profil')}>
              <Avatar src={me.avatar_url} name={me.name} className="st-face" />
              <span className="st-text"><strong>{me.name}</strong><span className="muted">{me.handle ?? t('st.viewProfile')}</span></span>
              <ChevronIcon />
            </button>
          )}

          <Section_ icon={<UserIcon2 />} title={t('st.sec.account')}>
            <Row title={t('st.account.type')} hint={me?.is_author ? t('st.account.hintAuthor') : t('st.account.hintReader')}><span className="st-val">{account}</span></Row>
            {me && !me.is_author && <Row title={t('st.account.becomeAuthor')} hint={t('st.account.becomeAuthorHint')} onClick={() => becomeAuthor()}><ChevronIcon /></Row>}
            {missing && <Row title={t('st.account.addSector')} hint={me!.author_drawing ? t('st.account.addWriting') : t('st.account.addDrawing')} onClick={() => becomeAuthor([me!.author_drawing ? 'writing' : 'drawing'])}><ChevronIcon /></Row>}
            {me && <Row title={t('o.mine')} hint={t('o.mineHint')} onClick={() => go('/commandes')}><ChevronIcon /></Row>}
            {me?.is_author && <Row title={t('o.title')} hint={t('o.studioHint')} onClick={() => go('/studio/commandes')}><ChevronIcon /></Row>}
            {me?.is_author && <Row title={t('st.account.studio')} hint={t('st.account.studioHint')} onClick={() => go('/studio')}><ChevronIcon /></Row>}
          </Section_>

          <Section_ icon={<GlobeIcon />} title={t('st.sec.language')}>
            <Seg title={t('st.language.title')} value={lang} options={LANGS.map(l => [l, l === 'fr' ? 'Français' : 'English'] as ['fr' | 'en', string])} onChange={setLang} />
            <p className="st-note muted">{t('st.language.hint')}</p>
          </Section_>

          <Section_ icon={<BookIcon />} title={t('st.sec.reading')}>
            <Slider title={t('st.reading.textSize')} value={s.readerSize} min={14} max={30} step={2} onChange={v => set({ readerSize: v })} fmt={v => `${v} px`} />
            <Seg title={t('st.reading.mangaMode')} value={s.mangaMode} options={[['scroll', t('st.reading.scroll')], ['paged', t('st.reading.paged')]]} onChange={v => set({ mangaMode: v })} />
            <Seg title={t('st.reading.mangaPages')} value={s.mangaFit} options={[['fit', t('st.reading.fit')], ['full', t('st.reading.full')]]} onChange={v => set({ mangaFit: v })} />
            <Switch on={s.remember} onChange={v => set({ remember: v })} title={t('st.reading.remember')} hint={t('st.reading.rememberHint')} />
          </Section_>

          <Section_ icon={<PaletteIcon />} title={t('st.sec.personalize')}>
            <button className="st-row bg-row" onClick={() => { haptic(); setBgOpen(true) }}>
              <span className="bg-current">
                {bgOn && <img className="bg-thumb" src={bg.items[0].url} alt="" />}
                <span className="st-text"><strong>{t('st.bg.title')}</strong><span className="muted">{bgSummary}</span></span>
              </span>
              <ChevronIcon />
            </button>
          </Section_>

          <Section_ icon={<PaletteIcon />} title={t('st.sec.appearance')}>
            <Switch on={s.calm} onChange={v => set({ calm: v })} title={t('st.calm')} hint={t('st.calmHint')} />
            <Switch on={s.haptics} onChange={v => set({ haptics: v })} title={t('st.haptics')} hint={t('st.hapticsHint')} />
          </Section_>

          <Section_ icon={<BellIcon size={20} />} title={t('st.sec.notifications')}>
            {prefs ? (
              <>
                <Switch on={prefs.newContent} onChange={v => update({ newContent: v })} title={t('st.notif.news')} hint={t('st.notif.newsHint')} />
                <Switch on={prefs.activity} onChange={v => update({ activity: v })} title={t('st.notif.activity')} hint={t('st.notif.activityHint')} />
                <Switch on={prefs.push} onChange={v => update({ push: v })} title={t('st.notif.push')} hint={t('st.notif.pushHint')} />
                {prefs.push && (
                  <Row title={t('st.notif.test')}
                    hint={test === 'ok' ? t('st.notif.testOk') : test === 'no' ? t('st.notif.testNo') : test === 'limit' ? t('st.notif.testLimit') : t('st.notif.testIdle')}
                    onClick={test === 'busy' ? undefined : () => void sendTest()}><MailIcon /></Row>
                )}
                {prefsError && <p className="st-note muted">{t('st.notif.saveError')}</p>}
              </>
            ) : <p className="st-note muted" style={{ borderTop: 0 }}>{prefsError ? t('st.notif.loadError') : t('common.loading')}</p>}
          </Section_>

          <Section_ icon={<ShieldIcon />} title={t('st.sec.privacy')}>
            <Row title={t('st.privacy.terms')} hint={t('st.privacy.termsHint')} onClick={() => { haptic(); open('rules') }}><ChevronIcon /></Row>
            {confirm ? (
              <div className="st-row st-col">
                <strong>{t('st.privacy.resetConfirm')}</strong>
                <span className="st-actions">
                  <button className="st-btn st-btn-ghost" onClick={() => setConfirm(false)}>{t('common.cancel')}</button>
                  <button className="st-btn st-btn-danger" onClick={wipe}>{t('st.privacy.resetBtn')}</button>
                </span>
              </div>
            ) : <Row title={t('st.privacy.reset')} hint={t('st.privacy.resetHint')} onClick={() => setConfirm(true)}><ChevronIcon /></Row>}
          </Section_>

          <Section_ icon={<HelpIcon />} title={t('st.sec.help')}>
            {FAQ_KEYS.map((n, i) => (
              <div key={n} className="st-faq">
                <button className="st-row" aria-expanded={faq === i} onClick={() => { haptic(); setFaq(faq === i ? null : i) }}>
                  <span className="st-text"><strong>{t(`faq.q${n}` as Key)}</strong></span>
                  <span className={`st-plus ${faq === i ? 'open' : ''}`} aria-hidden="true">+</span>
                </button>
                {faq === i && <p className="st-answer muted">{t(`faq.a${n}` as Key)}</p>}
              </div>
            ))}
            <Row title={t('st.help.write')} hint={t('st.help.writeHint')} onClick={() => { haptic(); open('support') }}><MailIcon /></Row>
            {BOT_URL && <Row title={t('st.help.bot')} hint={t('st.help.botHint')} onClick={() => { haptic(); openBot(BOT_URL) }}><ChevronIcon /></Row>}
          </Section_>

          <Section_ icon={<InfoIcon />} title={t('st.sec.about')}>
            <Row title={t('st.about.what')} hint={t('st.about.whatHint')} onClick={() => { haptic(); open('tour') }}><ChevronIcon /></Row>
            <Row title="Artgram"><span className="st-val">{t('st.about.version', { v: VERSION })}</span></Row>
          </Section_>
          <p className="ab-foot muted">{t('st.about.foot')}</p>
        </div>
      </div>
      {bgOpen && <BackgroundSheet onClose={() => setBgOpen(false)} />}
    </div>
  )
}
