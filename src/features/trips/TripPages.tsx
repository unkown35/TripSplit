import { ArrowRight, CalendarDays, Compass, MapPin, Plus, UsersRound } from 'lucide-react'
import { useCallback, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { ActionLink } from '../../components/ui/ActionLink'
import { useAuth } from '../auth/auth-context'
import { LocationField } from '../itinerary/LocationField'
import type { Coordinates } from '../itinerary/locations'
import { loadMyTrips, result, tripClient } from './data'
import type { Trip } from './data'
import { budgetInput, creationDetails, currencies, joinCredential, modes, travelStatus, zones } from './trip-input'
import { useMutationId, useTripAction, useTripClock, useTripRead } from './requests'
import './trips.css'

export function Notice({ text, retry }: { text: string; retry?: () => void }) {
  return (
    <div className="trip-notice">
      <p role={retry ? 'alert' : 'status'}>{text}</p>
      {retry && <button className="action-link action-link--secondary" type="button" onClick={retry}>Try again</button>}
    </div>
  )
}

export function TripFields({ trip }: { trip?: Trip }) {
  const [origin, setOrigin] = useState<Coordinates | null>(null)
  const [destination, setDestination] = useState<Coordinates | null>(null)
  return (
    <>
      <label className="trip-field trip-full">Trip name<input name="name" maxLength={120} required defaultValue={trip?.name} /></label>
      {!trip && <>
        <LocationField label="Origin" name="origin" coordinates={origin} nearby={destination ?? undefined} onPlace={setOrigin} />
        <LocationField label="Destination" name="destination" coordinates={destination} nearby={origin ?? undefined} onPlace={setDestination} />
        {([['origin',origin],['destination',destination]] as const).map(([name,place]) => place &&
          <input key={name} type="hidden" name={name+'_coordinates'} value={JSON.stringify({
            latitude: place.latitude, longitude: place.longitude,
          })} />
        )}
      </>}
      <label className="trip-field">Start date<input name="start_date" type="date" required defaultValue={trip?.start_date} /></label>
      <label className="trip-field">End date<input name="end_date" type="date" required defaultValue={trip?.end_date} /></label>
      <label className="trip-field">Base currency
        <select name="currency" defaultValue={trip?.currency ?? 'INR'}>{currencies.map(currency => <option key={currency}>{currency}</option>)}</select>
      </label>
      <label className="trip-field">Trip timezone
        <input name="timezone" list="trip-timezones" defaultValue={trip?.timezone ?? 'Asia/Kolkata'} required />
        <datalist id="trip-timezones">{zones.map(zone => <option key={zone} value={zone} />)}</datalist>
      </label>
      <label className="trip-field">Budget (optional)
        <input name="budget" inputMode="decimal" maxLength={20} defaultValue={trip ? budgetInput(trip) : ''} placeholder="0.00" />
      </label>
      {!trip && <label className="trip-field">Initial travel mode
        <select name="mode" defaultValue="train">
          {Object.entries(modes).map(([mode, label]) => <option key={mode} value={mode}>{label}</option>)}
        </select>
      </label>}
    </>
  )
}

export function MyTripsPage() {
  const { access } = useAuth()
  const user = access.status === 'ready' ? access.session?.user : undefined
  const userId = user?.id
  const now = useTripClock()
  const read = useCallback(() => userId ? loadMyTrips(userId) : Promise.resolve([]), [userId])
  const { response, refresh } = useTripRead(read)
  return (
    <div className="container-page trip-page">
      <header className="trip-page-header">
        <div><h1>My trips</h1><p>Your itineraries and travel groups.</p></div>
        <div className="trip-actions">
          <ActionLink to="/trips/demo" variant="secondary">Explore demo</ActionLink>
          <ActionLink to="/join" variant="secondary"><UsersRound size={17} aria-hidden="true" /> Join a trip</ActionLink>
          <ActionLink to="/trips/new"><Plus size={18} aria-hidden="true" /> Create trip</ActionLink>
        </div>
      </header>
      <p className="trip-account-link"><Link to="/account">{user?.is_anonymous ? 'Guest account' : 'Your account'}</Link></p>
      {!response && <Notice text="Loading your trips…" />}
      {response?.status === 'error' && <Notice text={response.message} retry={refresh} />}
      {response?.status === 'ready' && (response.data.length ? (
        <ul className="trip-card-grid">
          {response.data.map(({ trip, origin, destination, role, memberCount }) => (
            <li key={trip.id}>
              <Link className="trip-card" to={`/trips/${trip.id}`}>
                <div className="trip-card-meta"><MapPin size={20} aria-hidden="true" /><span className="trip-tag">{trip.is_demo ? 'Private demo' : travelStatus(trip, new Date(now))}</span></div>
                <h2>{trip.name}</h2>
                <p>{origin ?? 'Origin pending'} <span aria-hidden="true">→</span> {destination ?? 'Destination pending'}</p>
                <p className="trip-meta"><CalendarDays size={16} aria-hidden="true" /> {trip.start_date} to {trip.end_date}</p>
                <p className="trip-meta"><UsersRound size={16} aria-hidden="true" /> {memberCount} {memberCount === 1 ? 'member' : 'members'} · {role === 'admin' ? 'Admin' : 'Member'}</p>
                <div className="trip-card-meta"><span className="trip-tag">{trip.status === 'closed' ? 'Financially closed' : 'Open trip'}</span><ArrowRight size={18} aria-hidden="true" /></div>
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <div className="trip-empty">
          <Compass size={28} aria-hidden="true" />
          <h2>No trips yet</h2>
          <p>Create a trip or join with an invitation from your travel group.</p>
        </div>
      ))}
    </div>
  )
}

export function CreateTripPage() {
  const navigate = useNavigate()
  const mutation = useMutationId()
  const action = useTripAction()
  return (
    <div className="container-page trip-page">
      <header className="trip-page-header">
        <div><h1>Create a trip</h1><p>Set up your shared workspace and its first route leg.</p></div>
        <ActionLink to="/trips" variant="secondary">My trips</ActionLink>
      </header>
      <form className="trip-panel trip-form" onSubmit={(event) => {
        event.preventDefault()
        const fields = new FormData(event.currentTarget)
        void action.run(async () => {
          const details = creationDetails(fields)
          const tripId = result(await tripClient().rpc('create_trip', { p_details: details, p_request: mutation.forInput(details) }))
          void navigate(`/trips/${tripId}`, { replace: true })
        })
      }}>
        <TripFields />
        {action.error && <p className="auth-notice auth-notice--error trip-full" role="alert">{action.error}</p>}
        <div className="trip-full"><button type="submit" className="action-link action-link--primary" disabled={action.pending}>
          {action.pending ? 'Creating trip…' : 'Create trip'}
        </button></div>
      </form>
    </div>
  )
}

export function JoinTripPage() {
  const { inviteToken } = useParams()
  const action = useTripAction()
  const navigate = useNavigate()
  return (
    <div className="container-page auth-shell">
      <section className="auth-panel" aria-labelledby="join-heading">
        <span className="icon-tile" aria-hidden="true"><UsersRound size={21} /></span>
        <h1 id="join-heading">Join a trip</h1>
        <p className="auth-description">{inviteToken ? 'Use this invitation to join the shared workspace.' : 'Paste a join code or invitation link from your trip admin.'}</p>
        <form className="auth-form" onSubmit={event => {
          event.preventDefault()
          const data = new FormData(event.currentTarget)
          void action.run(async () => {
            const credential = joinCredential(inviteToken ?? String(data.get('credential') ?? ''))
            const response = result(await tripClient().rpc('redeem_trip_invite', { p_credential: credential })) as { status: string; trip_id?: string }
            if ((response.status === 'joined' || response.status === 'already_member') && response.trip_id) {
              void navigate(`/trips/${response.trip_id}`, { replace: true })
              return
            }
            if (response.status === 'inactive') throw new Error('Your participation in this trip has ended or is inactive. Contact the trip admin.')
            if (response.status === 'rate_limited') throw new Error('Too many attempts. Try again in a few minutes.')
            if (response.status === 'full') throw new Error('The trip or your account has reached its membership limit.')
            throw new Error('This invitation is invalid, expired, revoked, or has reached its use limit.')
          })
        }}>
          {!inviteToken && (
            <div className="auth-field">
              <label htmlFor="join-credential">Join code or link</label>
              <input id="join-credential" name="credential" autoCapitalize="none" autoComplete="off" spellCheck={false} maxLength={500} required />
            </div>
          )}
          {action.error && <p className="auth-notice auth-notice--error" role="alert">{action.error}</p>}
          <button className="action-link action-link--primary auth-submit" type="submit" disabled={action.pending}>
            {action.pending ? 'Joining trip…' : 'Join trip'} <ArrowRight size={18} aria-hidden="true" />
          </button>
        </form>
        <ActionLink to={inviteToken ? '/join' : '/trips'} variant="secondary">{inviteToken ? 'Enter another code' : 'My trips'}</ActionLink>
      </section>
    </div>
  )
}
