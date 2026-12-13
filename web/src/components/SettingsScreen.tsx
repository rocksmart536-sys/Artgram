import { useState, type CSSProperties, type ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { api } from '../api'
import { resetSettings, useSettings } from '../lib/settings'
import { useNotifPrefs } from '../lib/notifs'
import { useMe } from '../lib/me'
import { usePanels } from '../lib/panels'
import { haptic, openBot } from '../lib/telegram'
import { BG, BOT_URL, FAQ, SECTION_LABEL, VERSION, type Section } from '../data/app'
import { Avatar } from './Art'
import { BackArrow, BellIcon, BookIcon, ChevronIcon, HelpIcon, InfoIcon, MailIcon, PaletteIcon, ShieldIcon, UserIcon2 } from './Icons'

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

function Switch({ on, onChange, title, hint }: { on: boolean; onChange: (v: boolean) => void; title: string; hint?: string }) {
  return (
    <button className="st-row" role="switch" aria-checked={on} onClick={() => { haptic(); onChange(!on) }}>
      <span className="st-text"><strong>{title}</strong>{hint && <span className="muted">{hint}</span>}</span>
      <span className={`ab-switch ${on ? 'on' : ''}`} aria-hidden="true"><i /></span>
    </button>
  )
}

function Slider({ title, value, min, max, step, onChange, fmt }: { title: string; value: number; min: number; max: number; step: number; onChange: (v: number) => void; fmt: (v: number) => string }) {
  const pct = ((value - min) / (max - min)) * 100
  return (
    <div className="st-row st-col">
      <span className="st-line"><strong>{title}</strong><span className="st-val">{fmt(value)}</span></span>
      <input className="st-range" type="range" min={min} max={max} step={step} value={value} aria-label={title} style={{ '--p': `${pct}%` } as CSSProperties} onChange={e => onChange(Number(e.target.value))} />
    </div>
  )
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
  const [s, set] = useSettings()
  const { me } = useMe()
  const { open, becomeAuthor } = usePanels()
  const nav = useNavigate()
  const [faq, setFaq] = useState<number | null>(null)
  const [confirm, setConfirm] = useState(false)
  const { prefs, error: prefsError, update } = useNotifPrefs()
  const [test, setTest] = useState<'idle' | 'busy' | 'ok' | 'no' | 'limit'>('idle')

  const go = (path: string) => { haptic(); onClose(); nav(path) }
  const sendTest = async () => {
    haptic(); setTest('busy')
    try { setTest((await api.testNotification()).sent ? 'ok' : 'no') } catch (e) { setTest(String(e).includes('Trop') ? 'limit' : 'no') }
  }
  const wipe = () => { resetSettings(); window.location.reload() }

  const account = !me ? '' : me.is_author
    ? `Auteur · ${[me.author_drawing && 'dessin et manga', me.author_writing && 'livres et poèmes'].filter(Boolean).join(' + ')}`
    : 'Lecteur'
  const missing = me?.is_author && !(me.author_drawing && me.author_writing)

  const pickRow = (sec: Section, key: 'bgPickDessin' | 'bgPickPoesie') => {
    const list = BG[sec]
    const pick = s[key]
    return (
      <div className="st-row st-col" key={sec}>
        <strong>{SECTION_LABEL[sec]}</strong>
        <div className="bg-picks" role="radiogroup" aria-label={`Image de fond : ${SECTION_LABEL[sec]}`}>
          <button role="radio" aria-checked={pick < 0 || pick >= list.length} className="bg-pick bg-pick-all" onClick={() => { haptic(); set({ [key]: -1 }) }}>Défiler</button>
          {list.map((src, k) => (
            <button key={src} role="radio" aria-checked={pick === k} aria-label={`Image ${k + 1}`} className="bg-pick" style={{ backgroundImage: `url(${src})` }} onClick={() => { haptic(); set({ [key]: k }) }} />
          ))}
        </div>
      </div>
    )
  }

  return (
    <div className="st" role="dialog" aria-modal="true" aria-label="Paramètres">
      <header className="st-top">
        <button className="pn-icon" onClick={onClose} aria-label="Retour"><BackArrow /></button>
        <h1>Paramètres</h1>
      </header>
      <div className="st-scroll">
        <div className="st-inner">
          {me && (
            <button className="st-me" onClick={() => go('/profil')}>
              <Avatar src={me.avatar_url} name={me.name} className="st-face" />
              <span className="st-text"><strong>{me.name}</strong><span className="muted">{me.handle ?? 'Voir mon profil'}</span></span>
              <ChevronIcon />
            </button>
          )}

          <Section_ icon={<UserIcon2 />} title="Mon compte">
            <Row title="Type de compte" hint={me?.is_author ? 'Tu peux publier dans tes secteurs.' : 'Tu peux lire, aimer, commenter et suivre.'}><span className="st-val">{account}</span></Row>
            {me && !me.is_author && <Row title="Devenir auteur" hint="Publie des mangas, des dessins, des livres ou des poèmes." onClick={() => becomeAuthor()}><ChevronIcon /></Row>}
            {missing && <Row title="Ajouter un secteur" hint={me!.author_drawing ? 'Publier aussi des livres et des poèmes.' : 'Publier aussi des dessins et des mangas.'} onClick={() => becomeAuthor([me!.author_drawing ? 'writing' : 'drawing'])}><ChevronIcon /></Row>}
            {me?.is_author && <Row title="Mon studio" hint="Séries, chapitres, dessins, tutos." onClick={() => go('/studio')}><ChevronIcon /></Row>}
          </Section_>

          <Section_ icon={<BookIcon />} title="Lecture">
            <Slider title="Taille du texte des livres" value={s.readerSize} min={14} max={30} step={2} onChange={v => set({ readerSize: v })} fmt={v => `${v} px`} />
            <Seg title="Lecture des mangas" value={s.mangaMode} options={[['scroll', 'Défilement'], ['paged', 'Page par page']]} onChange={v => set({ mangaMode: v })} />
            <Seg title="Pages de manga" value={s.mangaFit} options={[['fit', 'Ajustées'], ['full', 'Pleine largeur']]} onChange={v => set({ mangaFit: v })} />
            <Switch on={s.remember} onChange={v => set({ remember: v })} title="Reprendre où j’en étais" hint="Retient le dernier chapitre ouvert de chaque série." />
          </Section_>

          <Section_ icon={<PaletteIcon />} title="Apparence">
            <Switch on={s.bg} onChange={v => set({ bg: v })} title="Fond d’écran animé" hint="Les illustrations défilent en arrière-plan, ou tu en gardes une seule." />
            {s.bg && (
              <>
                {pickRow('dessin', 'bgPickDessin')}
                {pickRow('poesie', 'bgPickPoesie')}
                <Seg title="Changement d’image" value={s.bgEvery} options={[[5, 'Rapide'], [8, 'Normal'], [20, 'Lent']]} onChange={v => set({ bgEvery: v })} />
                <Slider title="Assombrissement" value={s.bgDim} min={0.3} max={0.85} step={0.01} onChange={v => set({ bgDim: v })} fmt={v => `${Math.round(v * 100)} %`} />
                <Slider title="Flou du fond" value={s.bgBlur} min={0} max={16} step={1} onChange={v => set({ bgBlur: v })} fmt={v => `${v} px`} />
              </>
            )}
            <Switch on={s.calm} onChange={v => set({ calm: v })} title="Mode calme" hint="Réduit les animations et les effets de mouvement." />
            <Switch on={s.haptics} onChange={v => set({ haptics: v })} title="Retour haptique" hint="Une légère vibration à chaque geste." />
          </Section_>

          <Section_ icon={<BellIcon size={20} />} title="Notifications">
            {prefs ? (
              <>
                <Switch on={prefs.newContent} onChange={v => update({ newContent: v })} title="Nouveautés" hint="Nouveaux chapitres, dessins, poèmes et tutos de tes auteurs." />
                <Switch on={prefs.activity} onChange={v => update({ activity: v })} title="Activité sur mes œuvres" hint="Likes, commentaires et nouveaux abonnés." />
                <Switch on={prefs.push} onChange={v => update({ push: v })} title="Messages Telegram" hint="Reçois aussi chaque notification en message du bot, avec un bouton pour l’ouvrir." />
                {prefs.push && (
                  <Row title="Tester les messages Telegram"
                    hint={test === 'ok' ? 'Message envoyé : regarde ta discussion avec le bot.' : test === 'no' ? 'Le bot ne peut pas t’écrire. Ouvre-le, appuie sur « Démarrer », puis réessaie.' : test === 'limit' ? 'Trop d’essais, réessaie dans une heure.' : 'Envoie-toi un message de test.'}
                    onClick={test === 'busy' ? undefined : () => void sendTest()}><MailIcon /></Row>
                )}
                {prefsError && <p className="st-note muted">Le dernier changement n’a pas pu être enregistré. Vérifie ta connexion.</p>}
              </>
            ) : <p className="st-note muted" style={{ borderTop: 0 }}>{prefsError ? 'Impossible de charger tes choix pour l’instant. Réessaie plus tard.' : 'Chargement…'}</p>}
          </Section_>

          <Section_ icon={<ShieldIcon />} title="Confidentialité et données">
            <Row title="Conditions d’utilisation" hint="Règles pour tous et conditions des auteurs." onClick={() => { haptic(); open('rules') }}><ChevronIcon /></Row>
            {confirm ? (
              <div className="st-row st-col">
                <strong>Remettre les réglages de l’app par défaut ?</strong>
                <span className="st-actions">
                  <button className="st-btn st-btn-ghost" onClick={() => setConfirm(false)}>Annuler</button>
                  <button className="st-btn st-btn-danger" onClick={wipe}>Réinitialiser</button>
                </span>
              </div>
            ) : <Row title="Réinitialiser l’app" hint="Remet la lecture et l’apparence par défaut." onClick={() => setConfirm(true)}><ChevronIcon /></Row>}
          </Section_>

          <Section_ icon={<HelpIcon />} title="Aide et contact">
            {FAQ.map(([q, a], i) => (
              <div key={q} className="st-faq">
                <button className="st-row" aria-expanded={faq === i} onClick={() => { haptic(); setFaq(faq === i ? null : i) }}>
                  <span className="st-text"><strong>{q}</strong></span>
                  <span className={`st-plus ${faq === i ? 'open' : ''}`} aria-hidden="true">+</span>
                </button>
                {faq === i && <p className="st-answer muted">{a}</p>}
              </div>
            ))}
            <Row title="Écrire au service" hint="Une question, un problème, une idée ? On te répond." onClick={() => { haptic(); open('support') }}><MailIcon /></Row>
            {BOT_URL && <Row title="Ouvrir le bot" hint="Artgram sur Telegram." onClick={() => { haptic(); openBot(BOT_URL) }}><ChevronIcon /></Row>}
          </Section_>

          <Section_ icon={<InfoIcon />} title="À propos">
            <Row title="À quoi sert Artgram ?" hint="Revoir la présentation de l’application." onClick={() => { haptic(); open('tour') }}><ChevronIcon /></Row>
            <Row title="Artgram"><span className="st-val">Version {VERSION}</span></Row>
          </Section_>
          <p className="ab-foot muted">Fait avec soin par l’équipe Artgram.</p>
        </div>
      </div>
    </div>
  )
}
