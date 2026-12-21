import { usePanels } from '../lib/panels'
import { useNotifs } from '../lib/notifs'
import { haptic } from '../lib/telegram'
import { useT } from '../i18n'
import { BellIcon, GearIcon } from './Icons'

/** Barre du haut, sur toutes les pages : notifications et paramètres. */
export default function TopBar() {
  const { open } = usePanels()
  const { unread } = useNotifs()
  const { t, lang, setLang } = useT()
  return (
    <div className="topbar">
      <div className="topbar-brand"><img src="/logo.png" alt="" width={28} height={28} /><span>Artgram</span></div>
      <div className="topbar-actions">
        <button className="topbar-btn topbar-lang" onClick={() => { haptic(); setLang(lang === 'fr' ? 'en' : 'fr') }} aria-label={t('topbar.lang')} title={t('topbar.lang')}>
          <span className={lang === 'fr' ? 'on' : ''}>FR</span><i>/</i><span className={lang === 'en' ? 'on' : ''}>EN</span>
        </button>
        <button className="topbar-btn" onClick={() => { haptic(); open('notifs') }} aria-label={unread ? t('topbar.notificationsUnread', { n: unread }) : t('topbar.notifications')}>
          <BellIcon />
          {unread > 0 && <span className="topbar-badge">{unread > 9 ? '9+' : unread}</span>}
        </button>
        <button className="topbar-btn" onClick={() => { haptic(); open('settings') }} aria-label={t('topbar.settings')}><GearIcon /></button>
      </div>
    </div>
  )
}
