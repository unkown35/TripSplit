import { useState } from 'react'
import { ActionLink } from '../../components/ui/ActionLink'
import { CloseFinances } from '../finances/CloseFinances'
import { result, tripClient } from './data'
import { useTripAction } from './requests'
import { useTrip } from './trip-context'
import { tripDetails } from './trip-input'
import { TripInvitations } from './TripInvitations'
import { TripFields } from './TripPages'

export function TripSettingsPage() {
  const { trip, canManage, refresh, now } = useTrip()
  const action = useTripAction()
  const [draft, setDraft] = useState<typeof trip>()
  const baseline = draft ?? trip
  const stale = baseline.version !== trip.version
  if (!canManage && !draft) return <section className="trip-panel"><h2>Trip settings</h2>
    <p>{trip.status === 'closed' ? 'This trip is financially closed.' : 'An active trip admin can edit trip settings and manage invitations.'}</p>
    <p>{trip.currency} · {trip.timezone}</p>
    {trip.status === 'closed' && <ActionLink to={`/trips/${trip.id}/analytics`} variant="secondary">View final financial report</ActionLink>}
  </section>
  return <>
    <section className="trip-panel">
      <h2>Trip settings</h2>
      <form key={baseline.version} className="trip-form" onChange={() => { if (!draft) setDraft(trip) }} onSubmit={event => {
        event.preventDefault()
        if (stale || !canManage) return
        const fields = new FormData(event.currentTarget)
        void action.run(async () => {
          result(await tripClient().rpc('update_trip', { p_trip: trip.id, p_version: baseline.version, p_details: tripDetails(fields) }))
          setDraft(undefined)
          refresh()
        })
      }}>
        <TripFields trip={baseline} />
        {action.error && <p className="trip-full auth-notice auth-notice--error" role="alert">{action.error}</p>}
        {stale && <div className="trip-full" role="status">
          <p>Trip settings changed while you were editing. Reload the latest fields to save a new edit.</p>
          <button className="action-link action-link--secondary" type="button" onClick={() => setDraft(undefined)}>Reload settings fields</button>
        </div>}
        {!canManage && <p className="trip-full" role="status">Trip settings editing is unavailable. Your draft is still shown.</p>}
        <div className="trip-full"><button type="submit" className="action-link action-link--primary" disabled={action.pending || stale || !canManage}>
          {action.pending ? 'Saving…' : 'Save settings'}
        </button></div>
      </form>
    </section>
    {canManage && <>{!trip.is_demo && <TripInvitations trip={trip} now={now} />}<CloseFinances /></>}
  </>
}
