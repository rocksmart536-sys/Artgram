import { openFile, tg } from './telegram'

const EXT: Record<string, string> = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/gif': 'gif', 'image/avif': 'avif' }
const slug = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60) || 'artgram'

/** Télécharge l'image ORIGINALE publiée (le fichier du serveur, pas une capture de l'affichage).
 *  - Dans Telegram récent : fenêtre de téléchargement native (downloadFile).
 *  - Dans Telegram plus ancien : le fichier s'ouvre dans le navigateur (même mécanisme que les fichiers de livres), d'où on l'enregistre.
 *  - Dans un navigateur : téléchargement direct. */
export async function downloadOriginal(url: string, title: string): Promise<'saved' | 'opened'> {
  const res = await fetch(url)
  if (!res.ok) throw new Error(String(res.status))
  const blob = await res.blob()
  const name = `${slug(title)}.${EXT[blob.type] ?? 'jpg'}`
  const w = tg()
  if (w?.initData) {
    if (w.downloadFile) { w.downloadFile({ url: location.origin + url + (url.includes('?') ? '&' : '?') + 'download=1', file_name: name }); return 'saved' }
    openFile(url, true); return 'opened'
  }
  const obj = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = obj; a.download = name; document.body.appendChild(a); a.click(); a.remove()
  setTimeout(() => URL.revokeObjectURL(obj), 10_000)
  return 'saved'
}
