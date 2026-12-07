import type { Leg, Mode, Stop, Trip } from '../trips/data'
import { tripLocalInput, tripLocalToUtc } from '../trips/trip-input'

export type DraftStop = Pick<Stop, 'id' | 'place_name' | 'arrival_at' | 'departure_at' | 'stay_minutes' | 'notes' | 'latitude' | 'longitude'> & { is_new: boolean }
export type RouteDraft = { stops: DraftStop[]; modes: Partial<Record<string, Mode>> }

export const edgeKey = (from: string, to: string) => from + '/' + to

export function draftRoute(stops: Stop[], legs: Leg[]): RouteDraft {
  return {
    stops: stops.map(({ id, place_name, arrival_at, departure_at, stay_minutes, notes, latitude, longitude }) => ({
      id, place_name, arrival_at, departure_at, stay_minutes, notes, latitude, longitude, is_new: false,
    })),
    modes: Object.fromEntries(legs.map(leg => [edgeKey(leg.from_stop_id, leg.to_stop_id), leg.mode])),
  }
}

export function moveStop(stops: DraftStop[], from: number, to: number) {
  if (!stops[from] || !stops[to] || from === to) return stops
  const ordered = [...stops]
  const [stop] = ordered.splice(from, 1)
  ordered.splice(to, 0, stop!)
  return ordered
}

export function readStop(fields: FormData, previous: DraftStop | undefined, timezone: string): DraftStop {
  const value = (field: string) => String(fields.get(field) ?? '').trim()
  const name = value('place_name')
  if (!name || name.length > 180 || /\p{Cc}/u.test(name)) throw new Error('Enter a place name of up to 180 characters.')
  const notes = value('notes')
  if (notes.length > 2000) throw new Error('Use up to 2,000 characters for the notes.')
  function schedule(field: 'arrival_at' | 'departure_at') {
    const local = value(field)
    if (!local) return null
    const original = previous?.[field]
    return original && (local.length === 16 ? local + ':00' : local) === tripLocalInput(original, timezone)
      ? original : tripLocalToUtc(local, timezone)
  }
  const arrival = schedule('arrival_at')
  const departure = schedule('departure_at')
  const manual = value('stay_minutes')
  let minutes = manual ? Number(manual) : null
  if (arrival && departure) {
    minutes = Math.floor((Date.parse(departure) - Date.parse(arrival)) / 60000)
    if (minutes < 0) throw new Error('Departure cannot be before arrival.')
  }
  if (minutes !== null && (!Number.isInteger(minutes) || minutes < 0 || minutes > 2147483647)) {
    throw new Error('Enter a supported whole number of minutes for the stay.')
  }
  const latitude = value('latitude') ? Number(value('latitude')) : null
  const longitude = value('longitude') ? Number(value('longitude')) : null
  if ((latitude === null) !== (longitude === null) || (latitude !== null &&
    (!Number.isFinite(latitude) || !Number.isFinite(longitude) || Math.abs(latitude) > 90 || Math.abs(longitude!) > 180))) {
    throw new Error('Enter both coordinates within the latitude and longitude ranges.')
  }
  return {
    id: previous?.id ?? crypto.randomUUID(), is_new: previous?.is_new ?? true,
    place_name: name, arrival_at: arrival, departure_at: departure, stay_minutes: minutes,
    notes: notes || null, latitude, longitude,
  }
}

export function routePlan(draft: RouteDraft, trip: Pick<Trip, 'timezone' | 'start_date' | 'end_date'>) {
  if (draft.stops.length < 2) throw new Error('Keep at least an origin and a destination.')
  let previousTime = -Infinity
  for (const stop of draft.stops) {
    for (const value of [stop.arrival_at, stop.departure_at]) {
      if (!value) continue
      const instant = Date.parse(value)
      const day = tripLocalInput(value, trip.timezone).slice(0, 10)
      if (day < trip.start_date || day > trip.end_date) throw new Error(`${stop.place_name} has a scheduled time outside the trip dates.`)
      if (instant < previousTime) throw new Error(`Check the schedule at ${stop.place_name}. Scheduled times must follow the order of the stops.`)
      previousTime = instant
    }
  }
  const legs = draft.stops.slice(1).map((stop, index) => {
    const from = draft.stops[index]!
    const mode = draft.modes[edgeKey(from.id, stop.id)]
    if (!mode) throw new Error(`Choose a travel mode from ${from.place_name} to ${stop.place_name}.`)
    return { from_stop_id: from.id, to_stop_id: stop.id, mode }
  })
  return { timezone: trip.timezone, stops: draft.stops, legs }
}
