import { supabase } from '../../lib/supabase/client'
import type { Database } from '../../lib/supabase/database.types'

type Tables = Database['public']['Tables']
export type Trip = Tables['trips']['Row']
export type Membership = Tables['trip_members']['Row']
export type Currency = Trip['currency']
export type Mode = Database['public']['Enums']['transport_mode']
export type Stop = Tables['route_stops']['Row']
export type Leg = Tables['route_legs']['Row']
type RouteSnapshot = { trip: Trip; stops: Stop[]; legs: Leg[] }
export type Invite = Pick<Tables['trip_invites']['Row'], 'id' | 'created_at' | 'expires_at' | 'revoked_at' | 'use_count' | 'max_uses'>
export type NewInvite = { id: string; token?: string; code?: string; expires_at?: string }

export class TripUnavailableError extends Error {
  constructor() { super('That trip is unavailable.') }
}

export function tripClient() {
  if (!supabase) throw new Error('The trip service is unavailable. Check the Supabase configuration.')
  return supabase
}

export function result<T>(response: { data: T | null; error: { code?: string; message: string } | null }): T {
  if (response.error) {
    const { code, message } = response.error
    const missing = code === 'PGRST202' || code === 'PGRST205'
    const safe = code && ['22023', '40001', '42501', '54000'].includes(code)
    const currency = code === '23514' && message === 'Currency is fixed after the first expense.'
    throw new Error(missing ? 'This feature is awaiting its database update.'
      : safe || currency ? message : 'TripSplit couldn’t complete that request. Check your connection and try again.')
  }
  if (response.data === null) throw new TripUnavailableError()
  return response.data
}

export function endpoints(stops: Stop[]) {
  const sorted = [...stops].filter(stop => stop.position !== null).sort((a, b) => a.position! - b.position!)
  return { origin: sorted[0]?.place_name, destination: sorted.at(-1)?.place_name }
}

export async function loadMyTrips(userId: string) {
  const client = tripClient()
  const mine = result(await client.from('trip_members').select('*').eq('user_id', userId))
  if (!mine.length) return []
  const ids = mine.map(row => row.trip_id)
  const groups = Array.from({ length: Math.ceil(ids.length / 12) }, (_, index) => ids.slice(index * 12, index * 12 + 12))
  const [trips, members] = await Promise.all([
    client.from('trips').select('*,origin_stop:route_stops(place_name),destination_stop:route_stops(place_name)')
      .in('id', ids).order('start_date', { ascending: false })
      .is('origin_stop.archived_at', null).is('destination_stop.archived_at', null)
      .order('position', { referencedTable: 'origin_stop', ascending: true }).limit(1, { referencedTable: 'origin_stop' })
      .order('position', { referencedTable: 'destination_stop', ascending: false }).limit(1, { referencedTable: 'destination_stop' }),
    Promise.all(groups.map(async group => result(await client.from('trip_members').select('trip_id').in('trip_id', group)))),
  ])
  const membersByTrip = new Map<string, number>()
  for (const row of members.flat()) membersByTrip.set(row.trip_id, (membersByTrip.get(row.trip_id) ?? 0) + 1)
  const ownMembership = new Map(mine.map(row => [row.trip_id, row]))
  return result(trips).map(trip => ({
    trip,
    role: ownMembership.get(trip.id)?.role,
    memberCount: membersByTrip.get(trip.id) ?? 0,
    origin: trip.origin_stop[0]?.place_name,
    destination: trip.destination_stop[0]?.place_name,
  }))
}

async function loadRoute(id: string): Promise<RouteSnapshot & { routeReady: boolean }> {
  const client = tripClient()
  const snapshot = await client.rpc('read_trip_route', { p_trip: id })
  if (snapshot.error?.code !== 'PGRST202') {
    return { ...result(snapshot) as RouteSnapshot, routeReady: true }
  }
  const trip = result<Trip>(await client.from('trips').select('*').eq('id', id).maybeSingle())
  const [stops, legs] = await Promise.all([
    client.from('route_stops').select('*').eq('trip_id', id).is('archived_at', null).order('position'),
    client.from('route_legs').select('*').eq('trip_id', id).is('archived_at', null),
  ])
  return { trip, stops: result(stops), legs: result(legs), routeReady: false }
}

export async function loadTrip(id: string) {
  if (!/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(id)) throw new Error('That trip is unavailable.')
  const client = tripClient()
  const route = await loadRoute(id)
  const memberships = result(await client.from('trip_members').select('*').eq('trip_id', id).order('joined_at'))
  const profiles = memberships.length
    ? result(await client.from('profiles').select('id,display_name').in('id', memberships.map(person => person.user_id)))
    : []
  const names = new Map(profiles.map(profile => [profile.id, profile.display_name]))
  return {
    ...route,
    members: memberships.map(person => ({ ...person, displayName: person.demo_name ?? names.get(person.user_id) ?? 'Traveller' })),
  }
}
export type TripView = Awaited<ReturnType<typeof loadTrip>>
