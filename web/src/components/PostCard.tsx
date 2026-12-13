import { useState } from 'react'
import { Link } from 'react-router-dom'
import { api, Post } from '../api'
import Art, { Avatar } from './Art'
import { timeAgo } from '../lib/format'
export default function PostCard({ post }: { post: Post }) {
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
        <button className={'icon' + (liked ? ' liked' : '')} onClick={like} aria-label="J’aime">♥</button>
        <small>{likes}</small>
        <div className="grow" />
        <Link className="icon" to={`/publication/${post.id}`} aria-label="Commentaires">💬</Link><small>{post.comments}</small>
        <div className="grow" />
        <button className={'icon' + (saved ? ' saved' : '')} onClick={save} aria-label="Favori">★</button>
      </div>
      {post.title && <p className="pad"><b>{post.title}</b></p>}
    </article>
  )
}
