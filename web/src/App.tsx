import { Routes, Route } from 'react-router-dom'
import Layout from './components/Layout'
import Home from './pages/Home'
import Artists from './pages/Artists'
import Commissions from './pages/Commissions'
import Tutorials from './pages/Tutorials'
import Messages from './pages/Messages'
import Profile from './pages/Profile'
import Post from './pages/Post'
import NewPost from './pages/NewPost'
import Notifications from './pages/Notifications'
import Publish from './pages/Publish'
import Writings from './pages/Writings'
import WorkPage from './pages/Work'
import NewWork from './pages/NewWork'
import Reader from './pages/Reader'
import ChapterEditor from './pages/ChapterEditor'
import Settings from './pages/Settings'

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route path="/" element={<Home />} />
        <Route path="/artistes" element={<Artists />} />
        <Route path="/commissions" element={<Commissions />} />
        <Route path="/tutoriels" element={<Tutorials />} />
        <Route path="/discussions" element={<Messages />} />
        <Route path="/discussions/:id" element={<Messages />} />
        <Route path="/profil" element={<Profile />} />
        <Route path="/parametres" element={<Settings />} />
        <Route path="/artiste/:id" element={<Profile />} />
        <Route path="/publication/:id" element={<Post />} />
        <Route path="/nouvelle-publication" element={<NewPost />} />
        <Route path="/notifications" element={<Notifications />} />
        <Route path="/publier" element={<Publish />} />
        <Route path="/ecrits" element={<Writings />} />
        <Route path="/ecrits/nouveau" element={<NewWork />} />
        <Route path="/ecrits/chapitre/:cid/modifier" element={<ChapterEditor />} />
        <Route path="/ecrits/:id" element={<WorkPage />} />
        <Route path="/ecrits/:id/modifier" element={<NewWork />} />
        <Route path="/ecrits/:id/chapitre/nouveau" element={<ChapterEditor />} />
        <Route path="/ecrits/:id/lire/:cid" element={<Reader />} />
      </Route>
    </Routes>
  )
}
