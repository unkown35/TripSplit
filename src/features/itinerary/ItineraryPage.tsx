import { closestCenter, DndContext, KeyboardSensor, PointerSensor, useSensor, useSensors } from '@dnd-kit/core'
import { SortableContext, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable'
import { ArrowDown, ArrowUp, Bike, Bus, Car, Footprints, GripVertical, MapPin, Pencil, Plane, Plus, TrainFront, Trash2 } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { result, tripClient } from '../trips/data'
import type { Mode, Trip } from '../trips/data'
import { useMutationId, useTripAction } from '../trips/requests'
import { useTrip } from '../trips/trip-context'
import { StopAttendancePanel, StopAttendanceSummary } from '../trips/StopAttendance'
import { LocationField } from './LocationField'
import { ItineraryMap } from './ItineraryMap'
import { googleDirections, googlePlace } from './map-route'
import { validCoordinates } from './locations'
import type { Coordinates } from './locations'
import { modes, tripLocalInput } from '../trips/trip-input'
import { draftRoute, edgeKey, moveStop, readStop, routePlan } from './route-model'
import type { DraftStop, RouteDraft } from './route-model'
import './itinerary.css'

const icons = { car_cab: Car, bus: Bus, train: TrainFront, flight: Plane, bike_two_wheeler: Bike, walking: Footprints }
const howLong = (minutes: number) => minutes < 60 ? `${minutes} min`
  : `${Math.floor(minutes / 60)} h${minutes % 60 ? ` ${minutes % 60} min` : ''}`
const asDate = (iso: string, timezone: string) => new Intl.DateTimeFormat('en-IN', {
  timeZone: timezone, dateStyle: 'medium', timeStyle: 'short',
}).format(new Date(iso))

function StopForm({ stop, timezone, nearby, apply, cancel }: {
  stop: DraftStop | undefined
  timezone: string
  nearby: Coordinates | undefined
  apply: (stop: DraftStop) => void
  cancel: () => void
}) {
  const [arrival, setArrival] = useState(stop?.arrival_at ? tripLocalInput(stop.arrival_at, timezone) : '')
  const [departure, setDeparture] = useState(stop?.departure_at ? tripLocalInput(stop.departure_at, timezone) : '')
  const [error, setError] = useState('')
  const [latitude, setLatitude] = useState(String(stop?.latitude ?? ''))
  const [longitude, setLongitude] = useState(String(stop?.longitude ?? ''))
  const coordinates = latitude.trim() && longitude.trim() && validCoordinates(Number(latitude),Number(longitude))
    ? { latitude:Number(latitude), longitude:Number(longitude) } : null
  const field = useRef<HTMLInputElement>(null)
  useEffect(() => { field.current?.focus() }, [])
  return (
    <section className="itinerary-edit-stop" aria-label={stop ? 'Edit stop' : 'Add stop'}>
      <h3>{stop ? 'Edit stop' : 'Add stop'}</h3>
      <form className="trip-form" onSubmit={event => {
        event.preventDefault()
        try { apply(readStop(new FormData(event.currentTarget), stop, timezone)) }
        catch (reason) { setError(reason instanceof Error ? reason.message : 'Check the stop details.') }
      }}>
        <LocationField className="trip-full" label="Place name" name="place_name" initial={stop?.place_name ?? ''}
          inputRef={field} coordinates={coordinates} nearby={nearby} onPlace={place => {
            setLatitude(String(place?.latitude ?? ''))
            setLongitude(String(place?.longitude ?? ''))
          }} />
        <label className="trip-field">Planned arrival<input type="datetime-local" step={1} name="arrival_at" value={arrival} onChange={event => setArrival(event.target.value)} /></label>
        <label className="trip-field">Planned departure<input type="datetime-local" step={1} name="departure_at" value={departure} onChange={event => setDeparture(event.target.value)} /></label>
        <p className="trip-muted trip-full">Times use {timezone}.</p>
        <label className="trip-field">Stay in minutes
          <input type="number" name="stay_minutes" min={0} max={2147483647} step={1} disabled={!!arrival && !!departure}
            defaultValue={stop && !(stop.arrival_at && stop.departure_at) ? stop.stay_minutes ?? '' : ''} />
        </label>
        {!!arrival && !!departure && <p className="trip-muted">Stay duration is calculated from arrival and departure.</p>}
        <label className="trip-field trip-full">Notes<textarea name="notes" rows={3} maxLength={2000} defaultValue={stop?.notes ?? ''} /></label>
        <details className="trip-full">
          <summary>Optional coordinates</summary>
          <div className="trip-form">
            <label className="trip-field">Latitude<input type="number" name="latitude" min={-90} max={90} step="any" value={latitude} onChange={event => setLatitude(event.target.value)} /></label>
            <label className="trip-field">Longitude<input type="number" name="longitude" min={-180} max={180} step="any" value={longitude} onChange={event => setLongitude(event.target.value)} /></label>
          </div>
        </details>
        {error && <p className="auth-notice auth-notice--error trip-full" role="alert">{error}</p>}
        <div className="itinerary-actions trip-full">
          <button className="action-link action-link--primary" type="submit">Apply stop</button>
          <button className="action-link action-link--secondary" type="button" onClick={cancel}>Cancel stop edit</button>
        </div>
      </form>
    </section>
  )
}

function StopRow({ stop, next, position, count, editing, disabled, mode, timezone, move, insert, edit, remove, setMode, selected, select }: {
  stop: DraftStop; next: DraftStop | undefined; position: number; count: number; editing: boolean; disabled: boolean
  mode: Mode | undefined; timezone: string; move: (from: number, to: number) => void
  insert: (index: number) => void; edit: (id: string) => void; remove: () => void
  setMode: (from: string, to: string, mode: Mode | undefined) => void
  selected: boolean; select: (id: string) => void
}) {
  const { setNodeRef, setActivatorNodeRef, transform, transition, isDragging, attributes, listeners } =
    useSortable({ id: stop.id, disabled: !editing || disabled })
  const Icon = mode ? icons[mode] : MapPin
  const endpoint = position === 0 ? 'Origin' : position === count - 1 ? 'Destination' : `Stop ${position}`
  const directions = next && mode ? googleDirections([stop,next],[mode]) : null
  return (
    <li ref={setNodeRef} className={isDragging ? 'itinerary-row itinerary-dragging' : 'itinerary-row'} style={{
      ...(transform && { transform: `translate3d(${transform.x}px,${transform.y}px,0)` }),
      transition,
    }}>
      <div className="itinerary-stop" data-selected={selected || undefined}>
        <div className="itinerary-stop-head">
          <div><span className="itinerary-marker">{endpoint}</span><h3>{stop.place_name}</h3></div>
          {editing && <div className="itinerary-actions">
            <button type="button" className="itinerary-tool itinerary-grip" ref={setActivatorNodeRef} {...attributes} {...listeners}
              disabled={disabled} aria-label={`Drag ${stop.place_name}`}><GripVertical size={17} aria-hidden="true" /></button>
            <button type="button" className="itinerary-tool" aria-label={`Move ${stop.place_name} up`} disabled={disabled || position === 0}
              onClick={() => move(position, position - 1)}><ArrowUp size={17} aria-hidden="true" /></button>
            <button type="button" className="itinerary-tool" aria-label={`Move ${stop.place_name} down`} disabled={disabled || position === count - 1}
              onClick={() => move(position, position + 1)}><ArrowDown size={17} aria-hidden="true" /></button>
            <button type="button" className="itinerary-tool" aria-label={`Edit ${stop.place_name}`} disabled={disabled}
              onClick={() => edit(stop.id)}><Pencil size={17} aria-hidden="true" /></button>
            {position > 0 && position < count - 1 && (
              <button type="button" className="itinerary-tool" aria-label={`Remove ${stop.place_name}`} disabled={disabled}
                onClick={remove}><Trash2 size={17} aria-hidden="true" /></button>
            )}
          </div>}
        </div>
        {(stop.arrival_at || stop.departure_at || stop.stay_minutes !== null) && (
          <dl className="itinerary-times">
            {stop.arrival_at && <div><dt>Arrival</dt><dd>{asDate(stop.arrival_at, timezone)}</dd></div>}
            {stop.departure_at && <div><dt>Departure</dt><dd>{asDate(stop.departure_at, timezone)}</dd></div>}
            {stop.stay_minutes !== null && <div><dt>Stay</dt><dd>{howLong(stop.stay_minutes)}</dd></div>}
          </dl>
        )}
        {stop.notes && <p className="itinerary-notes">{stop.notes}</p>}
        {!editing && <>
          <div className="route-map-controls">
            {validCoordinates(stop.latitude,stop.longitude) && <button type="button" className="action-link action-link--secondary"
              aria-pressed={selected} onClick={() => select(stop.id)}>Select {stop.place_name} on map</button>}
            <a href={googlePlace(stop)} target="_blank" rel="noreferrer">Open in Google Maps</a>
          </div>
          <StopAttendanceSummary stop={stop.id} />
        </>}
      </div>
      {next && <div className="itinerary-leg">
        <Icon size={19} aria-hidden="true" />
        {editing ? <>
          <label className="trip-field">
            {stop.place_name} to {next.place_name}
            <select value={mode ?? ''} disabled={disabled}
              onChange={event => setMode(stop.id, next.id, modes[event.target.value as Mode] ? event.target.value as Mode : undefined)}>
              <option value="">Choose travel mode</option>
              {Object.entries(modes).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </label>
          <button type="button" className="action-link action-link--secondary" disabled={disabled}
            aria-label={`Insert stop after ${stop.place_name}`} onClick={() => insert(position + 1)}><Plus size={16} aria-hidden="true" /> Insert stop</button>
        </> : <>
          <span>{mode ? modes[mode] : 'Travel mode pending'}</span>
          {directions && <a href={directions} target="_blank" rel="noreferrer">Google Maps directions</a>}
        </>}
      </div>}
    </li>
  )
}

type Target = { index: number } | { id: string }
type PendingRoute = RouteDraft & Pick<Trip, 'route_version' | 'timezone' | 'start_date' | 'end_date'>

export default function ItineraryPage() {
  const { trip, stops, legs, canEditRoute, routeReady, routeSaved, refresh, onRouteSaved } = useTrip()
  const [draft, setDraft] = useState<PendingRoute | null>(null)
  const [target, setTarget] = useState<Target | null>(null)
  const [status, setStatus] = useState('')
  const [conflict, setConflict] = useState(false)
  const [selected, select] = useState<string>()
  const [mapOpen, setMapOpen] = useState(false)
  const action = useTripAction()
  const request = useMutationId()
  const pointer = useSensor(PointerSensor, { activationConstraint: { distance: 6 } })
  const keyboard = useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  const sensors = useSensors(pointer, keyboard)
  const view = draft ?? draftRoute(stops, legs)
  const previous = target && 'id' in target ? view.stops.find(stop => stop.id === target.id) : undefined
  const neighbor = target && 'index' in target ? view.stops[target.index - 1] : undefined
  const nearby = neighbor && validCoordinates(neighbor.latitude,neighbor.longitude)
    ? { latitude:neighbor.latitude!, longitude:neighbor.longitude! } : undefined
  const able = canEditRoute && routeReady
  const disabled = action.pending || !able || conflict || !!target
  const nameOf = (id: string | number) => view.stops.find(stop => stop.id === id)?.place_name ?? 'Stop'

  function begin(add = false) {
    const { route_version, timezone, start_date, end_date } = trip
    const opened = { ...draftRoute(stops, legs), route_version, timezone, start_date, end_date }
    setDraft(opened)
    action.clearError()
    setConflict(false)
    setStatus('')
    if (add) setTarget({ index: Math.max(0, opened.stops.length - 1) })
  }

  function move(from: number, to: number) {
    if (disabled || !draft || from === to || !draft.stops[from] || !draft.stops[to]) return
    setDraft({ ...draft, stops: moveStop(draft.stops, from, to) })
    setStatus(`${draft.stops[from]!.place_name} moved to position ${to + 1}.`)
  }

  function apply(stop: DraftStop) {
    if (!draft || !target) return
    const updated = [...draft.stops]
    const index = 'index' in target ? target.index : updated.findIndex(current => current.id === target.id)
    updated.splice(index, 'index' in target ? 0 : 1, stop)
    setDraft({ ...draft, stops: updated })
    setTarget(null)
    setStatus(`${stop.place_name} updated in your draft.`)
  }

  async function saveRoute() {
    if (!draft || disabled) return
    const plan = routePlan(draft, draft)
    const payload = { p_trip: trip.id, p_version: draft.route_version, p_plan: plan }
    const response = await tripClient().rpc('save_trip_route', { ...payload, p_request: request.forInput(payload) })
    if (response.error?.code === '40001') setConflict(true)
    const version = result<number>(response)
    request.clear()
    setDraft(null)
    onRouteSaved(version)
  }

  return (
    <><section className="trip-panel itinerary-panel">
      <div className="trip-section-head">
        <div><h2>Itinerary</h2><p className="trip-muted">{trip.start_date} to {trip.end_date} · {trip.timezone}</p></div>
        {!draft && able && <div className="itinerary-actions">
          <button className="action-link action-link--secondary" type="button" onClick={() => begin()}>Edit itinerary</button>
          <button className="action-link action-link--primary" type="button" onClick={() => begin(true)}><Plus size={17} aria-hidden="true" /> Add stop</button>
        </div>}
      </div>
      {!routeReady && <p className="auth-notice" role="status">The saved route is available. Editing will be enabled after the database update.</p>}
      {!draft && <ItineraryMap stops={stops} legs={legs} selected={selected} select={select}
        open={mapOpen} toggle={() => setMapOpen(open => !open)} />}
      {routeSaved && !draft && <p className="auth-notice" role="status">Itinerary saved. Your trip members can see the changes after refresh.</p>}
      {draft && <div className="itinerary-draft-banner">
        <p>Review the order and choose a mode for each new connection before saving.</p>
        <button type="button" className="action-link action-link--secondary" disabled={disabled}
          onClick={() => setTarget({ index: Math.max(0, draft.stops.length - 1) })}><Plus size={17} aria-hidden="true" /> Add stop</button>
      </div>}
      {target && draft && <StopForm stop={previous} timezone={draft.timezone} nearby={nearby} apply={apply} cancel={() => setTarget(null)} />}
      {!view.stops.length && <p className="trip-empty">No stops have been saved for this trip.</p>}
      <DndContext sensors={sensors} collisionDetection={closestCenter} accessibility={{ announcements: {
        onDragStart: ({ active }) => `Picked up ${nameOf(active.id)}.`,
        onDragOver: ({ active, over }) => over ? `${nameOf(active.id)} is over ${nameOf(over.id)}.` : 'Outside the route.',
        onDragEnd: ({ active }) => `Dropped ${nameOf(active.id)}.`,
        onDragCancel: () => 'Reorder canceled.',
      } }} onDragEnd={({ active, over }) => {
        if (over) move(view.stops.findIndex(stop => stop.id === active.id), view.stops.findIndex(stop => stop.id === over.id))
      }}>
        <SortableContext items={view.stops.map(stop => stop.id)} strategy={verticalListSortingStrategy}>
          <ol className="itinerary-list" aria-label="Route stops">
            {view.stops.map((stop, position) => {
              const next = view.stops[position + 1]
              return <StopRow key={stop.id} stop={stop} next={next} position={position} count={view.stops.length}
                selected={selected === stop.id} select={id => { select(id); setMapOpen(true) }}
                editing={!!draft} disabled={disabled} timezone={draft?.timezone ?? trip.timezone}
                mode={next ? view.modes[edgeKey(stop.id, next.id)] : undefined}
                move={move} insert={index => setTarget({ index })} edit={id => setTarget({ id })}
                remove={() => {
                  if (!draft) return
                  setDraft({ ...draft, stops: draft.stops.filter(item => item.id !== stop.id) })
                  setStatus(`${stop.place_name} removed from your draft.`)
                }}
                setMode={(from, to, mode) => {
                  if (draft) setDraft({ ...draft, modes: { ...draft.modes, [edgeKey(from, to)]: mode } })
                }}
              />
            })}
          </ol>
        </SortableContext>
      </DndContext>
      {draft && <div className="itinerary-save">
        <p className="sr-only" role="status">{status}</p>
        {action.error && <p className="auth-notice auth-notice--error" role="alert">{action.error}</p>}
        {conflict && <p className="trip-muted">Reloading replaces this draft with the latest saved route.</p>}
        {!able && <p className="auth-notice" role="alert">Editing is unavailable for this trip or membership.</p>}
        <div className="itinerary-actions">
          {conflict
            ? <button className="action-link action-link--primary" type="button" onClick={refresh}>Reload latest route</button>
            : <button className="action-link action-link--primary" type="button" disabled={disabled}
              onClick={() => void action.run(saveRoute)}>{action.pending ? 'Saving route…' : 'Save route'}</button>}
          <button className="action-link action-link--secondary" type="button" disabled={action.pending} onClick={() => {
            setDraft(null)
            setTarget(null)
            setConflict(false)
            request.clear()
          }}>Cancel changes</button>
        </div>
      </div>}
    </section>{!draft && <StopAttendancePanel />}</>
  )
}
