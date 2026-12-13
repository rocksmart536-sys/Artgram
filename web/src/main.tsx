import React from 'react'
import ReactDOM from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import App from './App'
import { initTelegram } from './lib/telegram'
import { applySettings } from './lib/settings'
import './styles/tokens.css'
import './styles/app.css'
import './styles/panels.css'
import './styles/studio.css'

applySettings()
initTelegram()

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </React.StrictMode>
)
