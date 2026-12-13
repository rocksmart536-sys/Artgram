import 'dotenv/config'
import express from 'express'
import path from 'path'
import { fileURLToPath } from 'url'
import api from './routes/api.js'
import files from './routes/files.js'
import { startBot } from './bot/bot.js'
import { startScheduler } from './lib/scheduler.js'

const app = express()
app.use(express.json({ limit: '1mb' })) // chapitres jusqu'à 100 000 caractères
app.get('/health', (_req, res) => res.json({ ok: true }))
app.use('/api/files', files) // upload (auth) + lecture publique des fichiers
app.use('/api', api)

// Sert le front buildé (web/dist) depuis le même service Railway
const dist = path.join(path.dirname(fileURLToPath(import.meta.url)), '../../web/dist')
app.use(express.static(dist))
app.get('*', (req, res) => {
  if (req.path.startsWith('/api/')) return res.status(404).json({ error: 'introuvable' })
  res.sendFile(path.join(dist, 'index.html'))
})

app.use((err, _req, res, _next) => {
  if (err.type === 'entity.too.large') return res.status(413).json({ error: 'contenu trop volumineux' })
  if (err.type === 'entity.parse.failed') return res.status(400).json({ error: 'JSON invalide' })
  if (err.status && err.status < 500) return res.status(err.status).json({ error: err.message })
  console.error(err)
  res.status(500).json({ error: 'erreur serveur' })
})

app.listen(process.env.PORT || 3000, () => console.log('Serveur prêt'))
startBot()
startScheduler() // publie les chapitres programmés (un par jour, etc.)
