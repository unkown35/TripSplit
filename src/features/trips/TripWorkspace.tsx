import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { ArrowRight, Bike, Bus, Car, CircleCheck, Footprints, Plane, ReceiptText, RefreshCw, Route as RouteIcon, Settings, TrainFront, UsersRound } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { NavLink, Outlet, useLocation, useParams } from 'react-router'
import { ActionLink } from '../../components/ui/ActionLink'
import { useAuth } from '../auth/auth-context'
import { LedgerOverview } from '../expenses/LedgerSummary'
import { tripScreens } from '../workspace/screens'
import { endpoints, loadTrip, result, tripClient } from './data'
import type { TripView } from './data'
import { Notice } from './TripPages'
import { formatTripDateTime, modes, participationLabel, travelStatus } from './trip-input'
import { useTripClock } from './requests'
import { useTripQuery, useTripRefresh } from './trip-queries'
import { activityLabels, useLiveTrip } from './live-trip'
import { useAttendance } from './attendance'
import { DemoGuide } from './DemoGuide'
import { useTrip } from './trip-context'
import type { TripContext } from './trip-context'

export { TripMembersPage } from './TripMembersPage'
export { TripSettingsPage } from './TripSettingsPage'

export function TripWorkspace() {
  const { tripId } = useParams()
  const { access } = useAuth()
  const id = access.status === 'ready' ? access.session?.user.id : undefined
  const guest = access.status === 'ready' && access.session?.user.is_anonymous
  if (!id || !tripId) return <div className="container-page trip-page"><Notice text="Loading this trip…" /></div>
  return <TripScope key={id + ':' + tripId} tripId={tripId} id={id} guest={Boolean(guest)} />
}

function TripScope(props: { tripId: string; id: string; guest: boolean }) {
  const [cache] = useState(() => new QueryClient({ defaultOptions: { queries: {
    staleTime: 15000, retry: false, refetchOnReconnect: 'always',
  } } }))
  return <QueryClientProvider client={cache}><TripContent {...props} /></QueryClientProvider>
}

const syncLabels = {
  connecting: 'Connecting live updates…', connected: 'Live updates connected',
  reconnecting: 'Reconnecting…', refresh: 'Refresh required',
}

function TripContent({ tripId, id, guest }: { tripId: string; id: string; guest: boolean }) {
  const navigation = useRef<HTMLElement>(null)
  const { pathname } = useLocation()
  const now = useTripClock()
  const read = useCallback(() => loadTrip(tripId), [tripId])
  const { response, refresh: retryTrip, staleError } = useTripQuery(tripId, 'workspace', read)
  const refresh = useTripRefresh(tripId)
  const [saved, setSaved] = useState<{ trip: string; version: number }>()
  const viewer = response?.status === 'ready' ? response.data.members.find(person => person.user_id === id) : undefined
  const live = useLiveTrip(response?.status === 'ready' ? response.data.trip.id : tripId, viewer?.id)
  const attendance = useAttendance(tripId, !!viewer)
  useEffect(() => {
    const nav = navigation.current
    const active = nav?.querySelector<HTMLElement>('[aria-current="page"]')
    if (!nav || !active || nav.scrollWidth <= nav.clientWidth) return
    const container = nav.getBoundingClientRect()
    const item = active.getBoundingClientRect()
    if (item.left < container.left || item.right > container.right) {
      nav.scrollLeft += item.left - container.left - (container.width - item.width) / 2
    }
  }, [pathname, response?.status])
  if (!response) return <div className="container-page trip-page"><Notice text="Loading this trip…" /></div>
  if (response.status === 'error') return <div className="container-page trip-page">
    <h1>Trip unavailable</h1><Notice text={response.message} retry={retryTrip} />
    <ActionLink to="/trips" variant="secondary">My trips</ActionLink>
  </div>
  const data = response.data
  const { trip, stops } = data
  const status = viewer && participationLabel(viewer, now)
  const canEditRoute = trip.status === 'open' && (status === 'Active' || status === 'Departure scheduled')
  const canManage = canEditRoute && viewer?.role === 'admin'
  const { origin, destination } = endpoints(stops)
  const base = `/trips/${trip.id}`
  return (
    <div className="container-page trip-page trip-workspace">
      <header className="trip-page-header">
        <div>
          <h1>{trip.name}</h1>
          <p>{origin ?? 'Origin pending'} <span aria-hidden="true">→</span> {destination ?? 'Destination pending'} · {trip.start_date} to {trip.end_date}</p>
        </div>
        <div className="trip-actions trip-header-actions">
          {guest && <ActionLink to="/account" variant="secondary">Guest account</ActionLink>}
          <button type="button" className="action-link action-link--secondary" onClick={() => {
            refresh()
            if (live.state === 'refresh') live.retry()
          }}><RefreshCw size={15} aria-hidden="true" /> Refresh trip</button>
        </div>
      </header>
      <div className="trip-state">
        {trip.is_demo && <span className="trip-tag">Private demo</span>}
        <span className="trip-tag">{travelStatus(trip, new Date(now))}</span>
        <span className="trip-tag">{trip.status === 'closed' ? 'Financially closed' : 'Open trip'}</span>
        {viewer && <span className="trip-tag">{viewer.role === 'admin' ? 'Admin' : 'Member'} · {status}</span>}
        {viewer && <span className="trip-tag" role="status">{syncLabels[staleError ? 'refresh' : live.state]}</span>}
      </div>
      {live.notice && <p className="trip-muted" role="status">{live.notice}</p>}
      <div className="trip-shell">
        <nav ref={navigation} aria-label="Trip navigation" className="trip-nav">
          <NavLink end to={base}>Overview</NavLink>
          {tripScreens.map(screen => (
            <NavLink key={screen.path} to={`${base}/${screen.path}`}>
              <screen.icon size={17} aria-hidden="true" />{screen.title}
            </NavLink>
          ))}
        </nav>
        <div className="trip-content">
          <Outlet context={{
            ...data, attendance, canManage, canEditRoute, refresh, now, viewerId: viewer?.id,
            routeSaved: saved?.trip === trip.id && saved.version === trip.route_version,
            onRouteSaved(version) { setSaved({ trip: trip.id, version }); refresh() },
          } satisfies TripContext} />
        </div>
      </div>
    </div>
  )
}

const transportIcons = { car_cab: Car, bus: Bus, train: TrainFront, flight: Plane, bike_two_wheeler: Bike, walking: Footprints }

function RoutePreview({ stops, legs }: Pick<TripView, 'stops' | 'legs'>) {
  const byOrigin = new Map(legs.map(leg => [leg.from_stop_id, leg]))
  if (!stops.length) return <p>No itinerary stops have been added.</p>
  const hidden = stops.length > 6 ? stops.length - 5 : 0
  const preview = hidden ? [...stops.slice(0, 4), null, ...stops.slice(-1)] : stops
  return <ol className="trip-route" aria-label="Route preview">
    {preview.map(stop => {
      if (!stop) return <li key="remaining" className="trip-route-gap">{hidden} more stops</li>
      const leg = byOrigin.get(stop.id)
      const Transport = leg && transportIcons[leg.mode]
      const number = stops.indexOf(stop) + 1
      return <li key={stop.id}>
        <div><span className="trip-route-number">{number}</span><strong>{stop.place_name}</strong></div>
        {leg && Transport && <p><Transport size={15} aria-hidden="true" />{modes[leg.mode]}</p>}
      </li>
    })}
  </ol>
}

type Activity = { id: string; action: keyof typeof activityLabels; created_at: string }
const activityIcons = {
  trip_created: RouteIcon, settings_changed: Settings, member_joined: UsersRound,
  participation_changed: UsersRound, stop_attendance_changed: UsersRound, route_saved: RouteIcon,
  expense_created: ReceiptText, expense_updated: ReceiptText, expense_voided: ReceiptText, trip_closed: CircleCheck,
}

function RecentActivity({ trip }: { trip: TripView['trip'] }) {
  const read = useCallback(async () => {
    const response = await tripClient().rpc('read_trip_activity', { p_trip: trip.id })
    return response.error?.code === 'PGRST202' ? [] : result(response) as Activity[]
  }, [trip.id])
  const { response, refresh } = useTripQuery(trip.id, 'activity', read)
  if (!response || (response.status === 'ready' && !response.data.length)) return null
  return <section className="trip-panel">
    <h2>Recent activity</h2>
    {response.status === 'error' ? <Notice text={response.message} retry={refresh} /> :
      <ul className="trip-activity">{response.data.map(event => {
        const Icon = activityIcons[event.action] ?? CircleCheck
        return <li key={event.id}><Icon size={17} aria-hidden="true" />
          <span>{activityLabels[event.action] ?? 'Trip updated'}</span>
          <time dateTime={event.created_at}>{formatTripDateTime(event.created_at, trip.timezone)}</time></li>
      })}</ul>}
  </section>
}

export function TripOverviewPage() {
  const { trip, stops, legs, members, canManage, now } = useTrip()
  const active = members.filter(member => ['Active', 'Departure scheduled'].includes(participationLabel(member, now))).length
  const scheduled = members.filter(member => participationLabel(member, now) === 'Departure scheduled').length
  const upcoming = stops.filter(stop => stop.arrival_at && Date.parse(stop.arrival_at) >= now).slice(0, 3)
  return (
    <>
      <LedgerOverview travellerCount={members.length} />
      <section className="trip-panel">
        <div className="trip-section-head">
          <h2><RouteIcon size={21} aria-hidden="true" /> Itinerary preview</h2>
          <ActionLink to={`/trips/${trip.id}/itinerary`} variant="secondary">Open itinerary <ArrowRight size={15} aria-hidden="true" /></ActionLink>
        </div>
        <p className="trip-muted">{stops.length} {stops.length === 1 ? 'stop' : 'stops'} · {trip.start_date} to {trip.end_date}</p>
        <RoutePreview stops={stops} legs={legs} />
        {!!upcoming.length && <div><h3>Upcoming stops</h3><ul className="trip-people">{upcoming.map(stop =>
          <li key={stop.id}>{stop.place_name} · {formatTripDateTime(stop.arrival_at!, trip.timezone)}</li>,
        )}</ul></div>}
      </section>
      {trip.is_demo && <DemoGuide tripId={trip.id} />}
      <section className="trip-panel">
        <div className="trip-section-head">
          <h2><UsersRound size={21} aria-hidden="true" /> Travellers</h2>
          <ActionLink to={`/trips/${trip.id}/members`} variant="secondary">View members</ActionLink>
        </div>
        <p>{active} active · {members.length} total {members.length === 1 ? 'member' : 'members'}</p>
        {scheduled > 0 && <p className="trip-muted">{scheduled} {scheduled === 1 ? 'scheduled departure' : 'scheduled departures'}</p>}
        <ul className="trip-people">{members.slice(0, 8).map(member => <li key={member.id}>{member.displayName}</li>)}</ul>
        {canManage && !trip.is_demo && <ActionLink to={`/trips/${trip.id}/settings#invitations`}>Manage invitations</ActionLink>}
      </section>
      <RecentActivity trip={trip} />
    </>
  )
}
