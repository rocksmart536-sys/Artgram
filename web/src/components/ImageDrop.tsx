import { useState } from 'react'
import { api, type Uploaded } from '../api'
import { useT } from '../i18n'

/** Zone d'envoi d'une image (couverture, miniature…) : envoie le fichier tout de suite et rend { id, url }. */
export default function ImageDrop({ value, onChange, maxMb, label, hint, short = false }: {
  value: { id: string; url: string } | null; onChange: (v: { id: string; url: string } | null) => void
  maxMb: number; label: string; hint?: string; short?: boolean
}) {
  const { t } = useT()
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const pick = async (f?: File) => {
    if (!f) return
    if (!f.type.startsWith('image/')) { setErr(t('drop.choose')); return }
    setBusy(true); setErr('')
    try { const u: Uploaded = await api.upload(f, maxMb); onChange({ id: u.id, url: u.url }) } catch (e) { setErr((e as Error).message) } finally { setBusy(false) }
  }
  return (
    <>
      <label className={'drop cover-drop' + (short ? ' short' : '')}>
        {value ? <img src={value.url} alt="" /> : <><span className="plus">🖼</span><b>{busy ? t('drop.sending') : label}</b><small className="muted">{hint ?? t('drop.hint', { mb: maxMb })}</small></>}
        <input type="file" accept="image/jpeg,image/png,image/webp,image/gif" hidden onChange={e => { void pick(e.target.files?.[0]); e.target.value = '' }} />
      </label>
      {value && <button type="button" className="link pad" onClick={() => onChange(null)}>{t('drop.remove')}</button>}
      {err && <p className="err">{err}</p>}
    </>
  )
}
