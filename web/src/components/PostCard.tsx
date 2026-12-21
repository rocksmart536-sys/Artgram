import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { api, Post } from '../api'
import Art, { Avatar, demoImage } from './Art'
import { downloadOriginal } from '../lib/download'
import { timeAgo } from '../lib/format'
import { useMe } from '../lib/me'
import { socialApi, useSocialCaps } from '../lib/social'
import { haptic, notifyHaptic } from '../lib/telegram'
import { useT } from '../i18n'

/** Carte d'un dessin. `feed` = présentation « fil d'actualité » (page d'accueil) ; sans `feed`, la carte compacte habituelle (Hub). */
export default function PostCard({ post, feed, onDeleted }: { post: Post; feed?: boolean; onDeleted?: (id: number) => void }) {
  return feed ? <FeedPost post={post} onDeleted={onDeleted} /> : <ClassicPost post={post} />
}

function ClassicPost({ post }: { post: Post }) {
  const { t } = useT()
  const [liked, setLiked] = useState(post.liked)
  const [likes, setLikes] = useState(post.likes)
  const [saved, setSaved] = useState(post.saved)
  const like = () => api.likePost(post.id).then(r => { setLiked(r.liked); setLikes(r.count) }).catch(() => {})
  const save = () => api.savePost(post.id).then(r => setSaved(r.saved)).catch(() => {})
  return (
    <article className="card">
      <Link to={`/artiste/${post.user_id}`} className="row">
        <Avatar src={post.avatar_url} name={post.artist_name} />
        <div><b>{post.artist_name}</b><small className="muted block">{post.handle ? post.handle + ' · ' : ''}{timeAgo(post.created_at)}</small></div>
      </Link>
      <Link to={`/publication/${post.id}`}><Art hue={285} src={post.image_url} ratio={post.ratio} /></Link>
      <div className="row actions">
        <button className={'icon' + (liked ? ' liked' : '')} onClick={like} aria-label={t('common.like')}>♥</button>
        <small>{likes}</small>
        <div className="grow" />
        <Link className="icon" to={`/publication/${post.id}`} aria-label={t('common.comments')}>💬</Link><small>{post.comments}</small>
        <div className="grow" />
        <button className={'icon' + (saved ? ' saved' : '')} onClick={save} aria-label={t('common.favorite')}>★</button>
      </div>
      {post.title && <p className="pad"><b>{post.title}</b></p>}
    </article>
  )
}

/** Ratio largeur/hauteur lu dans « 115/139 » (valeur enregistrée avec la publication). */
function parseRatio(r?: string): number | null {
  const m = /^\s*([\d.]+)\s*[/:]\s*([\d.]+)\s*$/.exec(r ?? '')
  if (!m) return null
  const a = Number(m[1]), b = Number(m[2])
  return a > 0 && b > 0 ? a / b : null
}

/** Publication du fil d'accueil : en-tête artiste, dessin entier (jamais rogné ni déformé, vertical ou horizontal selon l'image), interactions et informations dessous. */
function FeedPost({ post, onDeleted }: { post: Post; onDeleted?: (id: number) => void }) {
  const { t, tn } = useT()
  const { me } = useMe()
  const caps = useSocialCaps()
  const [liked, setLiked] = useState(post.liked)
  const [likes, setLikes] = useState(post.likes)
  const [saved, setSaved] = useState(post.saved)
  const [reposted, setReposted] = useState(!!post.reposted)
  const [reposts, setReposts] = useState(post.reposts)
  const [nat, setNat] = useState<number | null>(null) // ratio réel de l'image, connu une fois chargée
  const [menu, setMenu] = useState(false)
  const [open, setOpen] = useState(false)
  const [toast, setToast] = useState('')
  const wrap = useRef<HTMLDivElement>(null)
  const timer = useRef<number>()
  const mine = !!me && me.id === post.user_id
  const link = `${location.origin}/publication/${post.id}`
  const ratio = nat ?? parseRatio(post.ratio) ?? 0.8
  const text = [post.title, post.caption].filter(Boolean).join('\n')
  const longText = text.length > 110 || text.split('\n').length > 2

  const say = (m: string) => { setToast(m); window.clearTimeout(timer.current); timer.current = window.setTimeout(() => setToast(''), 3500) }
  useEffect(() => () => window.clearTimeout(timer.current), [])
  useEffect(() => {
    if (!menu) return
    const away = (e: Event) => { if (!wrap.current?.contains(e.target as Node)) setMenu(false) }
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setMenu(false) }
    document.addEventListener('pointerdown', away); document.addEventListener('keydown', esc)
    return () => { document.removeEventListener('pointerdown', away); document.removeEventListener('keydown', esc) }
  }, [menu])

  const like = () => api.likePost(post.id).then(r => { setLiked(r.liked); setLikes(r.count) }).catch(e => say((e as Error).message))
  const save = () => api.savePost(post.id).then(r => setSaved(r.saved)).catch(e => say((e as Error).message))
  // Republier : seulement quand le serveur le gère ; le compteur affiché est celui du serveur
  const repost = async () => {
    if (!caps.reposts) return say(t('soc.soon'))
    haptic()
    try {
      const r = await socialApi.repost(post.id)
      setReposted(r.reposted); setReposts(r.count); notifyHaptic('success'); say(r.reposted ? t('soc.repostDone') : t('soc.repostUndone'))
    } catch (e) { notifyHaptic('error'); say((e as Error).message) }
  }
  const copy = async () => { try { await navigator.clipboard.writeText(link); say(t('feed.linkCopied')) } catch { say(t('feed.copyFail')) } }
  const share = async () => {
    haptic()
    if (typeof navigator.share === 'function') { try { await navigator.share({ title: post.title || post.artist_name, url: link }) } catch { /* partage annulé */ } return }
    await copy()
  }
  const download = async () => {
    setMenu(false); haptic()
    try { if ((await downloadOriginal(post.image_url, post.title || post.artist_name)) === 'opened') say(t('dl.opened')) }
    catch (e) { notifyHaptic('error'); say(t('dl.fail', { msg: (e as Error).message })) }
  }
  const remove = async () => {
    setMenu(false)
    if (!confirm(t('post.confirmDelete'))) return
    try { await api.deletePost(post.id); onDeleted?.(post.id) } catch (e) { say((e as Error).message) }
  }

  const meta = [
    typeof reposts === 'number' && reposts > 0 ? tn('soc.repostCount', reposts) : null,
    typeof post.views === 'number' ? tn('soc.views', post.views) : null,
  ].filter(Boolean)

  return (
    <article className="card pf">
      <header className="pf-head">
        <Link to={`/artiste/${post.user_id}`} className="pf-user" aria-label={t('feed.profile', { name: post.artist_name })}>
          <Avatar src={post.avatar_url} name={post.artist_name} />
          <span className="pf-who"><b className="ellipsis">{post.artist_name}</b><small className="muted ellipsis">{post.handle ? post.handle + ' · ' : ''}{timeAgo(post.created_at)}</small></span>
        </Link>
        <div className="pf-menu-wrap" ref={wrap}>
          <button className="icon" onClick={() => setMenu(m => !m)} aria-haspopup="menu" aria-expanded={menu} aria-label={t('feed.menu')}>⋯</button>
          {menu && (
            <div className="pf-menu" role="menu">
              <Link role="menuitem" to={`/publication/${post.id}`} onClick={() => setMenu(false)}>{t('feed.viewPost')}</Link>
              <button role="menuitem" onClick={() => { setMenu(false); void copy() }}>{t('feed.copyLink')}</button>
              <button role="menuitem" onClick={() => void download()}>{t('dl.hint')}</button>
              {mine && <button role="menuitem" className="danger" onClick={() => void remove()}>{t('common.delete')}</button>}
            </div>
          )}
        </div>
      </header>

      <Link to={`/publication/${post.id}`} className="pf-media" style={{ aspectRatio: String(ratio) }} aria-label={post.title || post.artist_name}>
        <img className="pf-img" src={post.image_url ?? demoImage(285)} alt={post.title || ''} loading="lazy" decoding="async"
          onLoad={e => { const i = e.currentTarget; if (i.naturalWidth && i.naturalHeight) setNat(i.naturalWidth / i.naturalHeight) }} />
      </Link>

      <div className="pf-actions">
        <button className={'icon' + (liked ? ' liked' : '')} onClick={like} aria-label={t('common.like')} aria-pressed={liked}>♥</button>
        <Link className="icon" to={`/publication/${post.id}`} aria-label={t('common.comments')}>💬</Link>
        <button className={'icon pa-repost' + (reposted ? ' on' : '') + (caps.reposts ? '' : ' off')} onClick={() => void repost()} aria-pressed={reposted} aria-disabled={!caps.reposts} title={caps.reposts ? undefined : t('soc.soon')} aria-label={reposted ? t('soc.reposted') : t('soc.repost')}>🔁</button>
        <button className="icon" onClick={() => void share()} aria-label={t('feed.share')}>↗</button>
        <div className="grow" />
        <button className={'icon' + (saved ? ' saved' : '')} onClick={save} aria-label={t('common.favorite')} aria-pressed={saved}>★</button>
      </div>

      <div className="pf-body">
        <p className="pf-likes"><b>{tn('feed.likes', likes)}</b></p>
        {text && (
          <>
            <p className={'pf-cap' + (open ? '' : ' clamp')}>
              {post.title && <b>{post.title}</b>}{post.title && post.caption && <br />}{post.caption}
            </p>
            {longText && <button className="pf-more" onClick={() => setOpen(o => !o)} aria-expanded={open}>{open ? t('feed.less') : t('feed.more')}</button>}
          </>
        )}
        <Link className="pf-comments" to={`/publication/${post.id}`}>{post.comments > 0 ? tn('feed.comments', post.comments) : t('feed.addComment')}</Link>
        {meta.length > 0 && <small className="pf-meta muted">{meta.join(' · ')}</small>}
      </div>
      {toast && <p className="pa-toast pf-toast" role="status">{toast}</p>}
    </article>
  )
}
