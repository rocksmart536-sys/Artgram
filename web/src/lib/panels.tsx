import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react'
import type { Sector } from '../api'

/** Écrans plein format ouverts par-dessus l'app : paramètres, notifications, service, devenir auteur, conditions. */
export type Panel = 'settings' | 'notifs' | 'support' | 'author' | 'rules' | 'tour' | null
type PanelApi = { panel: Panel; open: (p: Exclude<Panel, null>) => void; close: () => void; authorFor: Sector[]; becomeAuthor: (sectors?: Sector[]) => void }

const PanelContext = createContext<PanelApi>({ panel: null, open: () => {}, close: () => {}, authorFor: [], becomeAuthor: () => {} })

export function PanelProvider({ children }: { children: ReactNode }) {
  const [panel, setPanel] = useState<Panel>(null)
  const [authorFor, setAuthorFor] = useState<Sector[]>([])
  const open = useCallback((p: Exclude<Panel, null>) => setPanel(p), [])
  const close = useCallback(() => setPanel(null), [])
  // Ouvre les conditions pour devenir auteur (dans un secteur précis si on en demande un)
  const becomeAuthor = useCallback((sectors: Sector[] = []) => { setAuthorFor(sectors); setPanel('author') }, [])
  const value = useMemo(() => ({ panel, open, close, authorFor, becomeAuthor }), [panel, open, close, authorFor, becomeAuthor])
  return <PanelContext.Provider value={value}>{children}</PanelContext.Provider>
}
export const usePanels = () => useContext(PanelContext)
