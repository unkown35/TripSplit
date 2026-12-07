import { ArrowLeft, Compass } from 'lucide-react'
import { ActionLink } from '../components/ui/ActionLink'

export function NotFoundPage() {
  return (
    <div className="container-page boundary-page">
      <div className="boundary-panel">
        <span className="icon-tile" aria-hidden="true"><Compass size={24} /></span>
        <h1>Page not found</h1>
        <p>Check the address or return to the TripSplit home page.</p>
        <ActionLink to="/" variant="secondary">
          <ArrowLeft aria-hidden="true" size={18} /> Back to home
        </ActionLink>
      </div>
    </div>
  )
}
