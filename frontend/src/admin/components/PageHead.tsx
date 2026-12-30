import type { ReactNode } from 'react'

/** Titre et phrase d'introduction en haut de chaque page de l'admin, avec un bouton à droite si besoin. */
export const PageHead = ({ title, text, children }: { title: string; text: string; children?: ReactNode }) => (
  <header className="page-head">
    <div><h1>{title}</h1><p>{text}</p></div>
    {children}
  </header>
)
