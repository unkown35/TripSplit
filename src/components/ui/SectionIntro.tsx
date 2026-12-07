import type { ReactNode } from 'react'

type SectionIntroProps = {
  id: string
  label: string
  title: string
  children?: ReactNode
}

export function SectionIntro({ id, label, title, children }: SectionIntroProps) {
  return (
    <header className="section-intro">
      <p className="eyebrow">{label}</p>
      <h2 id={id}>{title}</h2>
      {children && <p className="section-description">{children}</p>}
    </header>
  )
}
