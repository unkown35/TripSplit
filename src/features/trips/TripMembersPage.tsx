import { useState } from 'react'
import { ActionLink } from '../../components/ui/ActionLink'
import { BalanceDetails } from '../expenses/LedgerSummary'
import { useTripLedger } from '../expenses/ledger'
import { result, tripClient } from './data'
import type { TripView } from './data'
import { participationTimeline } from './participation-timeline'
import { useTripAction } from './requests'
import { StopAttendancePanel } from './StopAttendance'
import { useTrip } from './trip-context'
import { formatTripDateTime, tripLocalInput, tripLocalToUtc } from './trip-input'

function ParticipationForm({ person, trip, canManage, refresh }: {
  person: TripView['members'][number]; trip: TripView['trip']; canManage: boolean; refresh: () => void
}) {
  const action = useTripAction()
  const [draft, setDraft] = useState<{ person: typeof person; timezone: string }>()
  const baseline = draft?.person ?? person
  const timezone = draft?.timezone ?? trip.timezone
  const stale = baseline.version !== person.version || timezone !== trip.timezone
  const start = tripLocalInput(baseline.effective_from, timezone)
  const end = baseline.effective_until ? tripLocalInput(baseline.effective_until, timezone) : ''
  function unchanged(candidate: string, stored: string) {
    return (candidate.length === 16 ? candidate + ':00' : candidate) === stored
  }
  if (!canManage && !draft) return null
  return (
    <details className="trip-edit">
      <summary>Edit participation</summary>
      <form key={baseline.version + ':' + timezone} className="trip-form"
        onChange={() => { if (!draft) setDraft({ person, timezone }) }} onSubmit={event => {
        event.preventDefault()
        if (stale || !canManage) return
        const fields = new FormData(event.currentTarget)
        void action.run(async () => {
          const from = String(fields.get('effective_from') ?? '')
          const to = String(fields.get('effective_until') ?? '')
          result(await tripClient().rpc('update_trip_participation', {
            p_trip: trip.id, p_member: baseline.id, p_version: baseline.version,
            p_start: unchanged(from, start) ? baseline.effective_from : tripLocalToUtc(from, timezone),
            p_end: !to ? null : unchanged(to, end) ? baseline.effective_until : tripLocalToUtc(to, timezone),
            p_reason: String(fields.get('reason') ?? ''),
          }))
          setDraft(undefined)
          refresh()
        })
      }}>
        <p className="trip-muted trip-full">Dates use {timezone}. Departure takes effect at the selected time.</p>
        <label className="trip-field">Effective start<input type="datetime-local" step={1} name="effective_from" defaultValue={start} required /></label>
        <label className="trip-field">Effective departure<input type="datetime-local" step={1} name="effective_until" defaultValue={end} /></label>
        <label className="trip-field trip-full">Reason for the change<textarea name="reason" required maxLength={500} rows={2} /></label>
        {action.error && <p className="trip-full auth-notice auth-notice--error" role="alert">{action.error}</p>}
        {stale && <div className="trip-full" role="status">
          <p>Participation changed while you were editing. Reload the latest fields to save a new edit.</p>
          <button className="action-link action-link--secondary" type="button" onClick={() => setDraft(undefined)}>Reload participation fields</button>
        </div>}
        {!canManage && <p className="trip-full" role="status">Participation editing is unavailable. Your draft is still shown.</p>}
        <button className="action-link action-link--primary" disabled={action.pending || stale || !canManage} type="submit">{action.pending ? 'Saving…' : 'Save participation'}</button>
      </form>
    </details>
  )
}

export function TripMembersPage() {
  const { trip, members, canManage, refresh, now } = useTrip()
  const ledger = useTripLedger(trip.id, null)
  const balances = new Map(ledger.response?.status === 'ready'
    ? ledger.response.data?.balances.map(balance => [balance.member_id, balance])
    : [])
  const timeline = participationTimeline(trip, members, now)
  const bars = new Map(timeline.rows.map(row => [row.id, row]))
  return (
    <><section className="trip-panel">
      <div className="trip-section-head">
        <h2>Participation timeline</h2>
        {canManage && !trip.is_demo && <ActionLink to={`/trips/${trip.id}/settings#invitations`}>Invite travellers</ActionLink>}
      </div>
      <p className="trip-muted">Travel dates {trip.start_date} to {trip.end_date} · {trip.timezone}</p>
      <div className="participation-axis" aria-hidden="true"><span>{timeline.first}</span><span>{timeline.last}</span></div>
      <div className="participation-track" aria-hidden="true">
        <span className="participation-travel" style={{ left: `${timeline.travelOffset}%`, width: `${timeline.travelWidth}%` }} />
      </div>
      {!ledger.response && <p role="status">Loading balances…</p>}
      {ledger.response?.status === 'error' && <div className="auth-notice auth-notice--error" role="alert"><p>{ledger.response.message}</p>
        <button type="button" className="action-link action-link--secondary" onClick={ledger.refresh}>Retry balances</button></div>}
      <ul className="trip-members">
        {members.map(person => {
          const bar = bars.get(person.id)!
          const balance = balances.get(person.id)
          return (
            <li key={person.id}>
              <div className="trip-card-meta"><h3>{person.displayName}</h3><span className="trip-tag">{person.role === 'admin' ? 'Admin' : 'Member'} · {bar.status}</span></div>
              {person.demo_name && <p className="trip-muted">{person.demo_name === 'Aman' ? 'Your demo role' : 'Example traveller'}</p>}
              <div className="participation-track" data-status={bar.status} aria-hidden="true">
                <span style={{ left: `${bar.offset}%`, width: `${bar.width}%` }} />
              </div>
              {(bar.late || bar.early) && <p className="trip-muted">
                {[bar.late && (bar.startDay ? `Starts on Day ${bar.startDay}` : 'Starts after the trip'),
                  bar.early && 'Leaves before the travel period ends'].filter(Boolean).join(' · ')}
              </p>}
              <dl className="trip-member-dates">
                <div><dt>Joined</dt><dd>{formatTripDateTime(person.joined_at, trip.timezone)}</dd></div>
                <div><dt>Effective start</dt><dd>{formatTripDateTime(person.effective_from, trip.timezone)}</dd></div>
                <div><dt>Effective departure</dt><dd>{person.effective_until ? formatTripDateTime(person.effective_until, trip.timezone) : 'Open-ended'}</dd></div>
              </dl>
              {person.effective_adjustment_reason && <p className="trip-muted">Adjustment reason: {person.effective_adjustment_reason}</p>}
              {balance && <BalanceDetails balance={balance} currency={trip.currency} />}
              <ParticipationForm person={person} trip={trip} canManage={canManage} refresh={refresh} />
            </li>
          )
        })}
      </ul>
    </section>
    <StopAttendancePanel /></>
  )
}
