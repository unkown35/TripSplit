import { ArrowRight, MapPinned, RefreshCw, Route as RouteIcon, UsersRound } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { NavLink, Outlet, useLocation, useParams } from 'react-router'
import { ActionLink } from '../../components/ui/ActionLink'
import { useAuth } from '../auth/auth-context'
import { BalanceDetails, LedgerOverview } from '../expenses/LedgerSummary'
import { useTripLedger } from '../expenses/ledger'
import { CloseFinances } from '../finances/CloseFinances'
import { tripScreens } from '../workspace/screens'
import { endpoints, loadTrip, result, tripClient } from './data'
import type { Invite, NewInvite, TripView } from './data'
import { Notice, TripFields } from './TripPages'
import { modes, participationLabel, travelStatus, tripDetails, tripLocalInput, tripLocalToUtc } from './trip-input'
import { useMutationId, useTripAction, useTripClock, useTripRead } from './requests'
import { useTrip } from './trip-context'
import type { TripContext } from './trip-context'

const time = (value: string, zone: string) => new Intl.DateTimeFormat('en-IN', {
  timeZone: zone, dateStyle: 'medium', timeStyle: 'short',
}).format(new Date(value))

export function TripWorkspace() {
  const { tripId } = useParams()
  const { access } = useAuth()
  const id = access.status === 'ready' ? access.session?.user.id : undefined
  const guest = access.status === 'ready' && access.session?.user.is_anonymous
  const now = useTripClock()
  const read = useCallback(() => id ? loadTrip(tripId ?? '') : Promise.reject(new Error('Sign in to open this trip.')), [id, tripId])
  const { response, refresh } = useTripRead(read)
  const [saved, setSaved] = useState<{ trip: string; version: number }>()
  if (!response) return <div className="container-page trip-page"><Notice text="Loading this trip…" /></div>
  if (response.status === 'error') return <div className="container-page trip-page">
    <h1>Trip unavailable</h1><Notice text={response.message} retry={refresh} />
    <ActionLink to="/trips" variant="secondary">My trips</ActionLink>
  </div>
  const data = response.data
  const { trip, members, stops } = data
  const viewer = members.find(person => person.user_id === id)
  const status = viewer && participationLabel(viewer, now)
  const canEditRoute = trip.status === 'open' && (status === 'Active' || status === 'Departure scheduled')
  const canManage = canEditRoute && viewer?.role === 'admin'
  const { origin, destination } = endpoints(stops)
  const base = `/trips/${trip.id}`
  return (
    <div className="container-page trip-page">
      <header className="trip-page-header">
        <div>
          <ActionLink to="/trips" variant="secondary">My trips</ActionLink>
          <h1>{trip.name}</h1>
          <p>{origin ?? 'Origin pending'} <span aria-hidden="true">→</span> {destination ?? 'Destination pending'} · {trip.start_date} to {trip.end_date}</p>
        </div>
        <div className="trip-actions">
          {guest && <ActionLink to="/account" variant="secondary">Guest account</ActionLink>}
          <button type="button" className="action-link action-link--secondary" onClick={refresh}><RefreshCw size={15} aria-hidden="true" /> Refresh trip</button>
        </div>
      </header>
      <div className="trip-state">
        <span className="trip-tag">{travelStatus(trip, new Date(now))}</span>
        <span className="trip-tag">{trip.status === 'closed' ? 'Financially closed' : 'Open trip'}</span>
        {viewer && <span className="trip-tag">{viewer.role === 'admin' ? 'Admin' : 'Member'} · {status}</span>}
      </div>
      <div className="trip-shell">
        <nav aria-label="Trip navigation" className="trip-nav">
          <NavLink end to={base}>Overview</NavLink>
          {tripScreens.map(screen => (
            <NavLink key={screen.path} to={`${base}/${screen.path}`}>
              <screen.icon size={17} aria-hidden="true" />{screen.title}
            </NavLink>
          ))}
        </nav>
        <div className="trip-content">
          <Outlet context={{
            ...data, canManage, canEditRoute, refresh, now, viewerId: viewer?.id,
            routeSaved: saved?.trip === trip.id && saved.version === trip.route_version,
            onRouteSaved(version) { setSaved({ trip: trip.id, version }); refresh() },
          } satisfies TripContext} />
        </div>
      </div>
    </div>
  )
}

function RoutePreview({ stops, legs }: Pick<TripView, 'stops' | 'legs'>) {
  const byOrigin = new Map(legs.map(leg => [leg.from_stop_id, leg]))
  if (!stops.length) return <p>No itinerary stops have been added.</p>
  const preview = stops.length <= 4 ? stops : [...stops.slice(0, 2), stops.at(-1)!]
  return <ol className="trip-route">
    {preview.map((stop, index) => {
      const leg = byOrigin.get(stop.id)
      return <li key={stop.id}>
        <div><MapPinned size={18} aria-hidden="true" /><strong>{stop.place_name}</strong></div>
        {leg && <p>{modes[leg.mode]}</p>}
        {stops.length > 4 && index === 1 && <p>{stops.length - preview.length} more stops</p>}
      </li>
    })}
  </ol>
}

export function TripOverviewPage() {
  const { trip, stops, legs, members, canManage, now } = useTrip()
  const active = members.filter(member => ['Active', 'Departure scheduled'].includes(participationLabel(member, now))).length
  const upcoming = stops.filter(stop => stop.arrival_at && Date.parse(stop.arrival_at) >= now).slice(0, 3)
  return (
    <>
      <section className="trip-panel">
        <div className="trip-section-head">
          <h2><RouteIcon size={21} aria-hidden="true" /> Itinerary preview</h2>
          <ActionLink to={`/trips/${trip.id}/itinerary`} variant="secondary">Open itinerary <ArrowRight size={15} aria-hidden="true" /></ActionLink>
        </div>
        <p className="trip-muted">{stops.length} {stops.length === 1 ? 'stop' : 'stops'} · {trip.start_date} to {trip.end_date}</p>
        <RoutePreview stops={stops} legs={legs} />
        {!!upcoming.length && <div><h3>Upcoming stops</h3><ul className="trip-people">{upcoming.map(stop =>
          <li key={stop.id}>{stop.place_name} · {time(stop.arrival_at!, trip.timezone)}</li>,
        )}</ul></div>}
      </section>
      <LedgerOverview />
      <section className="trip-panel">
        <div className="trip-section-head">
          <h2>{trip.status==='closed'?'Final finances':'Financial summary'}</h2>
          <div className="trip-actions">
            <ActionLink to={`/trips/${trip.id}/analytics`} variant="secondary">{trip.status==='closed'?'View final report':'View analytics'}</ActionLink>
            <ActionLink to={`/trips/${trip.id}/settlement`} variant="secondary">View settlement</ActionLink>
          </div>
        </div>
      </section>
      <section className="trip-panel">
        <div className="trip-section-head">
          <h2><UsersRound size={21} aria-hidden="true" /> Travellers</h2>
          <ActionLink to={`/trips/${trip.id}/members`} variant="secondary">View members</ActionLink>
        </div>
        <p>{active} active · {members.length} total {members.length === 1 ? 'member' : 'members'}</p>
        <ul className="trip-people">{members.slice(0, 8).map(member => <li key={member.id}>{member.displayName}</li>)}</ul>
        {canManage && <ActionLink to={`/trips/${trip.id}/settings#invitations`}>Manage invitations</ActionLink>}
      </section>
    </>
  )
}

function ParticipationForm({ person, trip, refresh }: {
  person: TripView['members'][number]; trip: TripView['trip']; refresh: () => void
}) {
  const action = useTripAction()
  const start = tripLocalInput(person.effective_from, trip.timezone)
  const end = person.effective_until ? tripLocalInput(person.effective_until, trip.timezone) : ''
  function unchanged(candidate: string, stored: string) {
    return (candidate.length === 16 ? candidate + ':00' : candidate) === stored
  }
  return (
    <details className="trip-edit">
      <summary>Edit participation</summary>
      <form className="trip-form" onSubmit={event => {
        event.preventDefault()
        const fields = new FormData(event.currentTarget)
        void action.run(async () => {
          const from = String(fields.get('effective_from') ?? '')
          const to = String(fields.get('effective_until') ?? '')
          result(await tripClient().rpc('update_trip_participation', {
            p_trip: trip.id, p_member: person.id, p_version: person.version,
            p_start: unchanged(from, start) ? person.effective_from : tripLocalToUtc(from, trip.timezone),
            p_end: !to ? null : unchanged(to, end) ? person.effective_until : tripLocalToUtc(to, trip.timezone),
            p_reason: String(fields.get('reason') ?? ''),
          }))
          refresh()
        })
      }}>
        <p className="trip-muted trip-full">Dates use {trip.timezone}. Departure takes effect at the selected time.</p>
        <label className="trip-field">Effective start<input type="datetime-local" step={1} name="effective_from" defaultValue={start} required /></label>
        <label className="trip-field">Effective departure<input type="datetime-local" step={1} name="effective_until" defaultValue={end} /></label>
        <label className="trip-field trip-full">Reason for the change<textarea name="reason" required maxLength={500} rows={2} /></label>
        {action.error && <p className="trip-full auth-notice auth-notice--error" role="alert">{action.error}</p>}
        <button className="action-link action-link--primary" disabled={action.pending} type="submit">{action.pending ? 'Saving…' : 'Save participation'}</button>
      </form>
    </details>
  )
}

export function TripMembersPage() {
  const { trip, members, canManage, refresh, now } = useTrip()
  const ledger = useTripLedger(trip.id, null)
  const balances = new Map(ledger.response?.status==='ready' ? ledger.response.data?.balances.map(balance => [balance.member_id,balance]) : [])
  return (
    <section className="trip-panel">
      <div className="trip-section-head">
        <h2>Members</h2>
        {canManage && <ActionLink to={`/trips/${trip.id}/settings#invitations`}>Invite travellers</ActionLink>}
      </div>
      <p className="trip-muted">All timestamps are shown in {trip.timezone}.</p>
      {!ledger.response && <p role="status">Loading balances…</p>}
      {ledger.response?.status==='error' && <div className="auth-notice auth-notice--error" role="alert"><p>{ledger.response.message}</p>
        <button type="button" className="action-link action-link--secondary" onClick={ledger.refresh}>Retry balances</button></div>}
      <ul className="trip-members">
        {members.map(person => <li key={person.id}>
          <div className="trip-card-meta"><h3>{person.displayName}</h3><span className="trip-tag">{person.role === 'admin' ? 'Admin' : 'Member'} · {participationLabel(person, now)}</span></div>
          <dl className="trip-member-dates">
            <div><dt>Joined</dt><dd>{time(person.joined_at, trip.timezone)}</dd></div>
            <div><dt>Effective start</dt><dd>{time(person.effective_from, trip.timezone)}</dd></div>
            <div><dt>Effective departure</dt><dd>{person.effective_until ? time(person.effective_until, trip.timezone) : 'Open-ended'}</dd></div>
          </dl>
          {person.effective_adjustment_reason && <p className="trip-muted">Adjustment reason: {person.effective_adjustment_reason}</p>}
          {balances.has(person.id) && <BalanceDetails balance={balances.get(person.id)!} currency={trip.currency} />}
          {canManage && <ParticipationForm person={person} trip={trip} refresh={refresh} />}
        </li>)}
      </ul>
    </section>
  )
}

function Invitations({ trip, now }: { trip: TripView['trip']; now: number }) {
  const { hash } = useLocation()
  const heading = useRef<HTMLHeadingElement>(null)
  const read = useCallback(async () => result(await tripClient().rpc('list_trip_invites', { p_trip: trip.id })) as Invite[], [trip.id])
  const { response, refresh } = useTripRead(read)
  const edit = useTripAction()
  const mutation = useMutationId()
  const [created, setCreated] = useState<NewInvite | null>(null)
  const [feedback, setFeedback] = useState('')
  useEffect(() => {
    if (hash === '#invitations') heading.current?.focus()
  }, [hash])
  const link = created?.token ? new URL(`/join/${created.token}`, window.location.origin).href : ''
  const code = created?.code?.match(/.{1,4}/g)?.join('-')?.toUpperCase()
  async function copy(text: string, label: string) {
    try {
      await navigator.clipboard.writeText(text)
      setFeedback(`${label} copied.`)
    } catch {
      setFeedback('Select the value and copy it manually.')
    }
  }
  return (
    <section className="trip-panel" id="invitations">
      <h2 ref={heading} tabIndex={-1}>Invitations</h2>
      <p className="trip-muted">Share links and codes with people you want to join as members.</p>
      <form className="trip-form" onSubmit={event => {
        event.preventDefault()
        const fields = new FormData(event.currentTarget)
        void edit.run(async () => {
          const hours = Number(fields.get('hours'))
          const rawUses = String(fields.get('uses') ?? '')
          const uses = rawUses ? Number(rawUses) : null
          const response = result(await tripClient().rpc('create_trip_invite', {
            p_trip: trip.id, p_hours: hours, p_max_uses: uses, p_request: mutation.forInput([trip.id, hours, uses]),
          })) as NewInvite
          mutation.clear()
          setCreated(response)
          setFeedback(response.token ? 'Invitation ready to share.' : 'The request already created an invitation. Revoke it and create another if you need a new link.')
          refresh()
        })
      }}>
        <label className="trip-field">Expires in
          <select name="hours" defaultValue="24"><option value="1">1 hour</option><option value="24">24 hours</option><option value="72">3 days</option><option value="168">7 days</option></select>
        </label>
        <label className="trip-field">Maximum uses (optional)<input type="number" min={1} max={60} name="uses" /></label>
        <div className="trip-full"><button className="action-link action-link--primary" type="submit" disabled={edit.pending}>Create invitation</button></div>
      </form>
      {edit.error && <p className="auth-notice auth-notice--error" role="alert">{edit.error}</p>}
      {feedback && <p className="auth-notice" role="status">{feedback}</p>}
      {link && code && <div className="trip-form trip-edit">
        <p className="trip-muted trip-full">Copy these details now. TripSplit only shows them when the invitation is created.</p>
        <label className="trip-field">Invitation link<input readOnly value={link} /></label>
        <label className="trip-field">Join code<input readOnly value={code} /></label>
        <button className="action-link action-link--secondary" type="button" onClick={() => void copy(link, 'Link')}>Copy link</button>
        <button className="action-link action-link--secondary" type="button" onClick={() => void copy(code, 'Code')}>Copy code</button>
      </div>}
      {!response && <Notice text="Loading invitations…" />}
      {response?.status === 'error' && <Notice text={response.message} retry={refresh} />}
      {response?.status === 'ready' && <ul className="trip-members">
        {response.data.map(invite => {
          const status = invite.revoked_at ? 'Revoked' : Date.parse(invite.expires_at) <= now ? 'Expired'
            : invite.max_uses !== null && invite.use_count >= invite.max_uses ? 'Used up' : 'Active'
          return <li key={invite.id}>
            <div className="trip-card-meta"><strong>{status}</strong><span>Used {invite.use_count}{invite.max_uses ? ` of ${invite.max_uses}` : ''}</span></div>
            <p>Expires {time(invite.expires_at, trip.timezone)}</p>
            {status === 'Active' && <button className="action-link action-link--secondary" type="button" disabled={edit.pending}
              onClick={() => void edit.run(async () => {
                const revoked = result(await tripClient().rpc('revoke_trip_invite', { p_trip: trip.id, p_invite: invite.id }))
                if (!revoked) throw new Error('This invitation is unavailable.')
                if (created?.id === invite.id) setCreated(null)
                setFeedback('Invitation revoked.')
                refresh()
              })}>Revoke invitation</button>}
          </li>
        })}
      </ul>}
    </section>
  )
}

export function TripSettingsPage() {
  const { trip, canManage, refresh, now } = useTrip()
  const action = useTripAction()
  if (!canManage) return <section className="trip-panel"><h2>Trip settings</h2>
    <p>{trip.status === 'closed' ? 'This trip is financially closed.' : 'An active trip admin can edit trip settings and manage invitations.'}</p>
    <p>{trip.currency} · {trip.timezone}</p>
    {trip.status==='closed' && <ActionLink to={`/trips/${trip.id}/analytics`} variant="secondary">View final financial report</ActionLink>}
  </section>
  return <>
    <section className="trip-panel">
      <h2>Trip settings</h2>
      <form className="trip-form" onSubmit={event => {
        event.preventDefault()
        const fields = new FormData(event.currentTarget)
        void action.run(async () => {
          result(await tripClient().rpc('update_trip', { p_trip: trip.id, p_version: trip.version, p_details: tripDetails(fields) }))
          refresh()
        })
      }}>
        <TripFields trip={trip} />
        {action.error && <p className="trip-full auth-notice auth-notice--error" role="alert">{action.error}</p>}
        <div className="trip-full"><button type="submit" className="action-link action-link--primary" disabled={action.pending}>
          {action.pending ? 'Saving…' : 'Save settings'}
        </button></div>
      </form>
    </section>
    <Invitations trip={trip} now={now} />
    <CloseFinances />
  </>
}
