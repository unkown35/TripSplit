import type { Leg, Mode, Stop } from '../trips/data'
import { validCoordinates } from './locations'

export type MapStop = Pick<Stop, 'id' | 'place_name' | 'latitude' | 'longitude' | 'position'>
type MapLeg = Pick<Leg, 'from_stop_id' | 'to_stop_id' | 'mode'>

export function mapRoute(stops: MapStop[], legs: MapLeg[]) {
  const ordered = stops.filter(stop => stop.position !== null).sort((a,b) => a.position! - b.position!)
  const markers = ordered.flatMap((stop,index) => validCoordinates(stop.latitude,stop.longitude)
    ? [{ id: stop.id, name: stop.place_name, number: index+1,
      role: index === 0 ? 'Origin' : index === ordered.length-1 ? 'Destination' : 'Stop '+index,
      coordinates: [stop.longitude!,stop.latitude!] as [number,number] }] : [])
  const coordinates = new Map(markers.map(marker => [marker.id,marker.coordinates]))
  const modes = new Map(legs.map(leg => [leg.from_stop_id+'/'+leg.to_stop_id,leg.mode]))
  const segments = ordered.slice(1).flatMap((stop,index) => {
    const previous = ordered[index]!
    const from = coordinates.get(previous.id)
    const to = coordinates.get(stop.id)
    const mode = modes.get(previous.id+'/'+stop.id)
    return from && to && mode ? [{ from,to,mode }] : []
  })
  return { ordered, markers, segments, missing: ordered.length-markers.length }
}

type MapsPlace = Pick<MapStop,'latitude'|'longitude'|'place_name'>
const query = (stop: MapsPlace) => validCoordinates(stop.latitude,stop.longitude)
  ? stop.latitude+','+stop.longitude : stop.place_name
const travelMode: Partial<Record<Mode,string>> = {
  car_cab:'driving', walking:'walking', bike_two_wheeler:'two-wheeler',
}

export function googlePlace(stop: MapsPlace) {
  return 'https://www.google.com/maps/search/?'+new URLSearchParams({api:'1',query:query(stop)})
}

export function googleDirections(stops: MapsPlace[], modes: Mode[]) {
  if (stops.length < 2 || stops.length > 5 || modes.length !== stops.length-1) return null
  const mode = travelMode[modes[0]!]
  if (!mode || modes.some(item => travelMode[item] !== mode)) return null
  const params = new URLSearchParams({
    api:'1', origin:query(stops[0]!), destination:query(stops.at(-1)!), travelmode:mode,
  })
  if (stops.length > 2) {
    const intermediates = stops.slice(1,-1).map(query)
    if (intermediates.some(place => place.includes('|'))) return null
    params.set('waypoints',intermediates.join('|'))
  }
  const url = 'https://www.google.com/maps/dir/?'+params
  return url.length <= 2048 ? url : null
}
