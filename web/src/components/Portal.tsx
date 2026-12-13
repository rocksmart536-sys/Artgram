import { createPortal } from 'react-dom'
import type { ReactNode } from 'react'

/** Affiche son contenu dans <body> : un plein écran ou une feuille passe ainsi au-dessus de la navigation. */
export default function Portal({ children }: { children: ReactNode }) {
  return createPortal(children, document.body)
}
