import { useEffect, type ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import type { Notif } from '../api'
import { clearNotifs, markAllRead, markRead, refreshNotifs, useNotifs } from '../lib/notifs'
import { usePanels } from '../lib/panels'
import { haptic } from '../lib/telegram'
import { timeAgo } from '../lib/format'
import { BackArrow, BellIcon, BookIcon, CommentIcon, HeartIcon, PenIcon, PersonPlusIcon, PlayIcon } from './Icons'

const ICON: Record<Notif['kind'], ReactNode> = {
  chapter: <BookIcon />, work: <PenIcon />, post: <PenIcon />, tutorial: <PlayIcon />,
  like: <HeartIcon />, comment: <CommentIcon />, follow: <PersonPlusIcon />, support: <CommentIcon />,
}

export default function NotificationsPanel({ onClose }: { onClose: () => void }) {
  const { list, unread } = useNotifs()
  const { open } = usePanels()
  const nav = useNavigate()
  useEffect(() => void refreshNotifs(), []) // à l'ouverture, on actualise tout de suite

  const go = (n: Notif) => {
    haptic()
    markRead(n.id)
    if (n.kind === 'support') { open('support'); return }
    if (n.link) { onClose(); nav(n.link) }
  }

  return (
    <div className="pn" role="dialog" aria-modal="true" aria-label="Notifications">
      <header className="pn-head">
        <button className="pn-icon" onClick={onClose} aria-label="Retour"><BackArrow /></button>
        <h1>Notifications</h1>
        {unread > 0 && <button className="pn-link" onClick={markAllRead}>Tout lire</button>}
      </header>
      <div className="pn-scroll">
        {list.length === 0 ? (
          <div className="pn-empty">
            <span className="ch-orb" aria-hidden="true"><BellIcon size={34} /></span>
            <h2>Rien pour l’instant</h2>
            <p className="muted">Quand un auteur que tu suis publie un chapitre, ou quand quelqu’un aime ou commente tes œuvres, ça apparaît ici.</p>
          </div>
        ) : (
          <ul className="pn-list">
            {list.map(n => (
              <li key={n.id}>
                <button className={`pn-item ${n.read ? '' : 'unread'}`} onClick={() => go(n)}>
                  <span className="pn-kind" aria-hidden="true">{ICON[n.kind]}</span>
                  <span className="pn-text"><strong>{n.title}</strong>{n.body && <span>{n.body}</span>}<em>{timeAgo(n.createdAt)}</em></span>
                  {!n.read && <span className="pn-dot" aria-label="Non lue" />}
                </button>
              </li>
            ))}
          </ul>
        )}
        <div className="pn-foot">
          {list.length > 0 && <button className="pn-link" onClick={clearNotifs}>Effacer tout</button>}
          <button className="pn-link" onClick={() => open('settings')}>Réglages des notifications</button>
        </div>
      </div>
    </div>
  )
}
