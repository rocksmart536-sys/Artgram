import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { api, type Me, type Sector } from '../api'

type MeState = { me: Me | null; loaded: boolean; setMe: (m: Me) => void; reload: () => void; can: (s: Sector | 'any') => boolean }
const MeContext = createContext<MeState>({ me: null, loaded: false, setMe: () => {}, reload: () => {}, can: () => false })

/** Profil connecté, partagé par toutes les pages : devenir auteur est vu partout, tout de suite. */
export function MeProvider({ children }: { children: ReactNode }) {
  const [me, setMe] = useState<Me | null>(null)
  const [loaded, setLoaded] = useState(false)
  const reload = useCallback(() => { api.me().then(setMe).catch(() => {}).finally(() => setLoaded(true)) }, [])
  useEffect(reload, [reload])
  const value = useMemo<MeState>(() => ({
    me, loaded, setMe, reload,
    // Peut-il publier dans ce secteur ? 'any' = au moins un secteur (tutoriels)
    can: s => !!me && (s === 'drawing' ? me.author_drawing : s === 'writing' ? me.author_writing : me.is_author),
  }), [me, loaded, reload])
  return <MeContext.Provider value={value}>{children}</MeContext.Provider>
}
export const useMe = () => useContext(MeContext)
