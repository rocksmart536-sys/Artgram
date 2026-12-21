import { useState } from 'react'
import { api, type Me } from '../api'
import { useMe } from '../lib/me'
import { haptic } from '../lib/telegram'
import { Avatar } from './Art'
import { CloseIcon } from './Icons'
import { useT } from '../i18n'

/** Feuille « Modifier le profil » : nom, bio et photo (par défaut, ceux de Telegram). */
export default function EditProfileSheet({ me, onClose }: { me: Me; onClose: () => void }) {
  const { t } = useT()
  const { setMe } = useMe()
  const [name, setName] = useState(me.name)
  const [bio, setBio] = useState(me.bio ?? '')
  const [avatar, setAvatar] = useState<{ id: string | null; url: string | null }>({ id: undefined as never, url: me.avatar_url })
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')

  const pick = async (f?: File) => {
    if (!f) return
    setBusy(true); setErr('')
    try { const u = await api.upload(f, 10); setAvatar({ id: u.id, url: u.url }) } catch (e) { setErr((e as Error).message) } finally { setBusy(false) }
  }
  const save = async () => {
    haptic(); setBusy(true); setErr('')
    try {
      setMe(await api.updateMe({ name, bio, ...(avatar.id !== (undefined as never) ? { avatar_file_id: avatar.id } : {}) }))
      onClose()
    } catch (e) { setErr((e as Error).message); setBusy(false) }
  }
  return (
    <div className="sh-back" onClick={onClose}>
      <div className="sh" role="dialog" aria-modal="true" aria-label={t('edit.title')} onClick={e => e.stopPropagation()}>
        <header className="sh-head"><h2>{t('edit.title')}</h2><button className="pn-icon" onClick={onClose} aria-label={t('common.close')}><CloseIcon /></button></header>
        <label className="edit-avatar">
          <Avatar src={avatar.url} name={name} />
          <span>{busy ? t('edit.uploading') : t('edit.changePhoto')}</span>
          <input type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={e => { void pick(e.target.files?.[0]); e.target.value = '' }} />
        </label>
        <label className="st-label">{t('edit.name')}<input className="st-input" value={name} maxLength={60} onChange={e => setName(e.target.value)} /></label>
        <label className="st-label">{t('edit.bio')}<textarea className="st-input st-area" value={bio} maxLength={300} rows={3} onChange={e => setBio(e.target.value)} /></label>
        {err && <p className="sh-err" role="alert">{err}</p>}
        <button className="st-btn st-btn-primary" disabled={busy || !name.trim()} onClick={() => void save()}>{t('common.save')}</button>
      </div>
    </div>
  )
}
