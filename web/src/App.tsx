import { Routes, Route } from 'react-router-dom'
import Layout from './components/Layout'
import Home from './pages/Home'
import Hub from './pages/Hub'
import Read from './pages/Read'
import Tutorials from './pages/Tutorials'
import Tutorial from './pages/Tutorial'
import Profile from './pages/Profile'
import Post from './pages/Post'
import Series from './pages/Series'
import Reader from './pages/Reader'
import OneShot from './pages/OneShot'
import Studio from './pages/studio/Studio'
import NewPost from './pages/studio/NewPost'
import OneShotEditor from './pages/studio/OneShotEditor'
import SeriesEditor from './pages/studio/SeriesEditor'
import ChapterEditor from './pages/studio/ChapterEditor'
import SeriesManager from './pages/studio/SeriesManager'
import NewTutorial from './pages/studio/NewTutorial'
import OrdersStudio from './pages/studio/OrdersStudio'
import Orders from './pages/Orders'
import OrderDetail from './pages/OrderDetail'
import { MeProvider } from './lib/me'
import { PanelProvider } from './lib/panels'
import { useT } from './i18n'

function NotFound() {
  const { t } = useT()
  return <div className="empty big"><h2>{t('common.pageNotFound')}</h2></div>
}

export default function App() {
  return (
    <MeProvider>
      <PanelProvider>
        <Routes>
          <Route element={<Layout />}>
            {/* Onglets */}
            <Route path="/" element={<Home />} />
            <Route path="/hub" element={<Hub />} />
            <Route path="/lire" element={<Read />} />
            <Route path="/tutos" element={<Tutorials />} />
            <Route path="/profil" element={<Profile />} />
            {/* Lecture */}
            <Route path="/artiste/:id" element={<Profile />} />
            <Route path="/serie/:id" element={<Series />} />
            <Route path="/serie/:id/lire/:cid" element={<Reader />} />
            <Route path="/ecrit/:id" element={<OneShot />} />
            <Route path="/publication/:id" element={<Post />} />
            <Route path="/tuto/:id" element={<Tutorial />} />
            {/* Commandes (Telegram Stars) */}
            <Route path="/commandes" element={<Orders />} />
            <Route path="/commande/:id" element={<OrderDetail />} />
            {/* Studio des auteurs */}
            <Route path="/studio" element={<Studio />} />
            <Route path="/studio/dessin" element={<NewPost />} />
            <Route path="/studio/ecrit" element={<OneShotEditor />} />
            <Route path="/studio/ecrit/:id" element={<OneShotEditor />} />
            <Route path="/studio/serie/nouvelle" element={<SeriesEditor />} />
            <Route path="/studio/serie/:id" element={<SeriesManager />} />
            <Route path="/studio/serie/:id/modifier" element={<SeriesEditor />} />
            <Route path="/studio/serie/:id/chapitre/nouveau" element={<ChapterEditor />} />
            <Route path="/studio/chapitre/:cid/modifier" element={<ChapterEditor />} />
            <Route path="/studio/tuto" element={<NewTutorial />} />
            <Route path="/studio/commandes" element={<OrdersStudio />} />
            <Route path="*" element={<NotFound />} />
          </Route>
        </Routes>
      </PanelProvider>
    </MeProvider>
  )
}
