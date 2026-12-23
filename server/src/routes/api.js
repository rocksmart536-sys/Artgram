import { Router } from 'express'
import { auth } from '../middleware/auth.js'
import { idParam } from '../utils/http.js'
import me from './me.js'
import posts from './posts.js'
import artists from './artists.js'
import works, { meta } from './works.js'
import chapters, { workChapters } from './chapters.js'
import tutorials from './tutorials.js'
import notifications from './notifications.js'
import support from './support.js'
import translate from './translate.js'
import { social, comments } from './social.js'

const r = Router()
r.use(auth)
r.param('id', idParam)

r.get('/meta', meta)                       // genres, thèmes, catégories, limites d'envoi
r.use('/me', me)                           // profil, devenir auteur, bienvenue
r.use('/posts', posts)                     // dessins et croquis (Hub)
r.use('/artists', artists)                 // auteurs, abonnements
r.use('/works/:id/chapters', workChapters) // création d'un chapitre
r.use('/works', works)                     // mangas, livres, poèmes, textes
r.use('/chapters', chapters)               // lecture, likes, modification des chapitres
r.use('/tutorials', tutorials)             // tutoriels vidéo (auteurs)
r.use('/notifications', notifications)
r.use('/support', support)
r.use('/social', social)
r.use('/comments', comments)         // likes de commentaires
r.use('/translate', translate)

export default r
