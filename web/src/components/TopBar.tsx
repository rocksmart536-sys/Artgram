import { usePanels } from '../lib/panels'
import { useNotifs } from '../lib/notifs'
import { haptic } from '../lib/telegram'
import { BellIcon, GearIcon } from './Icons'

/** Barre du haut, sur toutes les pages : notifications et paramètres. */
export default function TopBar() {
  const { open } = usePanels()
  const { unread } = useNotifs()
  return (
    <div className="topbar">
      <div className="topbar-brand"><img src="/logo.png" alt="" width={28} height={28} /><span>Artgram</span></div>
      <div className="topbar-actions">
        <button className="topbar-btn" onClick={() => { haptic(); open('notifs') }} aria-label={unread ? `Notifications, ${unread} non lues` : 'Notifications'}>
          <BellIcon />
          {unread > 0 && <span className="topbar-badge">{unread > 9 ? '9+' : unread}</span>}
        </button>
        <button className="topbar-btn" onClick={() => { haptic(); open('settings') }} aria-label="Paramètres"><GearIcon /></button>
      </div>
    </div>
  )
}
