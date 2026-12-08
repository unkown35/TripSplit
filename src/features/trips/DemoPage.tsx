import { Compass } from 'lucide-react'
import { useNavigate } from 'react-router'
import { ActionLink } from '../../components/ui/ActionLink'
import { result, tripClient } from './data'
import { useMutationId, useTripAction } from './requests'

export default function DemoPage() {
  const navigate = useNavigate()
  const action = useTripAction()
  const request = useMutationId()
  function open(fresh: boolean) {
    void action.run(async () => {
      const id = result(await tripClient().rpc('open_evaluator_demo', {
        p_fresh: fresh, p_request: request.forInput(fresh),
      }))
      void navigate('/trips/'+id, { replace: true })
    })
  }
  return <div className="container-page trip-page">
    <section className="trip-panel demo-entry">
      <span className="icon-tile" aria-hidden="true"><Compass size={22} /></span>
      <h1>Explore Rajasthan Trip</h1>
      <p>Try a six-day itinerary with real edits, example travellers and a ready-to-use expense ledger.</p>
      <p>You play Aman, the trip admin. Your demo is private and saves your changes. A fresh copy keeps your earlier demo in My trips.</p>
      {action.error && <p className="auth-notice auth-notice--error" role="alert">{action.error}</p>}
      {action.pending && <p role="status">Preparing your demo…</p>}
      <div className="trip-actions">
        <button className="action-link action-link--primary" type="button" disabled={action.pending} onClick={() => open(false)}>Open my demo</button>
        <button className="action-link action-link--secondary" type="button" disabled={action.pending} onClick={() => open(true)}>Start a fresh copy</button>
        <ActionLink to="/trips" variant="secondary">My trips</ActionLink>
      </div>
    </section>
  </div>
}
