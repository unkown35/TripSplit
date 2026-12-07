import { ArrowLeft } from 'lucide-react'
import { ActionLink } from '../../components/ui/ActionLink'
import type { PlannedScreen } from './screens'

export function PlannedPage({ screen }: { screen: PlannedScreen }) {
  const Icon = screen.icon

  return (
    <div className="container-page boundary-page">
      <div className="boundary-panel">
        <span className="icon-tile" aria-hidden="true"><Icon size={24} /></span>
        <p className="eyebrow">Planned for Phase {screen.phase}</p>
        <h1>{screen.title}</h1>
        <p>{screen.summary} This feature is unavailable in the current preview.</p>
        <ActionLink to="/workspace" variant="secondary">
          <ArrowLeft aria-hidden="true" size={18} /> All workspace screens
        </ActionLink>
      </div>
    </div>
  )
}
