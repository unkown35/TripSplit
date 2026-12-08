import { expect, it } from 'vitest'
import { googleDirections, googlePlace, mapRoute } from './map-route'
import { basemap, mapRequest } from './basemap'

const names = ['Delhi','Jaipur','Ajmer','Pushkar','Udaipur']
const stops = names.map((place_name,position) => ({
  id:place_name,place_name,position,latitude:28-position/2,longitude:77-position/2,
}))

it('uses saved positions for Rajasthan markers and never bridges a stop with missing coordinates', () => {
  const legs = [
    {from_stop_id:'Delhi',to_stop_id:'Jaipur',mode:'train'},
    {from_stop_id:'Jaipur',to_stop_id:'Ajmer',mode:'walking'},
    {from_stop_id:'Ajmer',to_stop_id:'Pushkar',mode:'car_cab'},
    {from_stop_id:'Pushkar',to_stop_id:'Udaipur',mode:'bus'},
  ] as const
  const route = mapRoute([...stops].reverse(),[...legs])
  expect(route.markers.map(stop=>[stop.name,stop.number,stop.role])).toEqual([
    ['Delhi',1,'Origin'],['Jaipur',2,'Stop 1'],['Ajmer',3,'Stop 2'],['Pushkar',4,'Stop 3'],['Udaipur',5,'Destination'],
  ])
  expect(route.segments.map(leg=>leg.mode)).toEqual(['train','walking','car_cab','bus'])
  const missing = mapRoute(stops.map(stop=>stop.id==='Ajmer'?{...stop,latitude:null}:stop),[...legs])
  expect(missing.ordered.map(stop=>stop.id)).toEqual(names)
  expect(missing.markers.map(stop=>stop.number)).toEqual([1,2,4,5])
  expect(missing.segments.map(leg=>leg.mode)).toEqual(['train','bus'])
  const reordered = mapRoute(stops.map(stop=>stop.id==='Ajmer'?{...stop,position:1}:stop.id==='Jaipur'?{...stop,position:2}:stop),[])
  expect(reordered.markers.map(stop=>stop.id)).toEqual(['Delhi','Ajmer','Jaipur','Pushkar','Udaipur'])
})

it('encodes Google Maps destinations and mobile-length waypoints and omits unsupported modes', () => {
  const manual = {place_name:'Jaipur & Ajmer, India',latitude:null,longitude:null}
  expect(new URL(googlePlace(manual)).searchParams.get('query')).toBe(manual.place_name)
  const url = googleDirections(stops,['car_cab','car_cab','car_cab','car_cab'])
  expect(new URL(url!).searchParams.get('travelmode')).toBe('driving')
  expect(new URL(url!).searchParams.get('waypoints')?.split('|')).toHaveLength(3)
  expect(new URL(googleDirections(stops.slice(0,2),['walking'])!).searchParams.get('travelmode')).toBe('walking')
  expect(googleDirections(stops.slice(0,2),['train'])).toBeNull()
  expect(googleDirections(stops.slice(0,2),['bus'])).toBeNull()
  expect(googleDirections(stops.slice(0,2),['flight'])).toBeNull()
  expect(googleDirections(stops,['car_cab','walking','car_cab','car_cab'])).toBeNull()
})

it('uses the key-free tile service with visible attribution and an origin-only referral', () => {
  expect(basemap()).toMatchObject({
    tiles:['https://tile.openstreetmap.org/{z}/{x}/{y}.png'],
    attribution:expect.stringContaining('© OpenStreetMap contributors'),
    maxzoom:19,
  })
  const tile = 'https://tile.openstreetmap.org/10/724/432.png'
  expect(mapRequest(tile)).toEqual({url:tile,referrerPolicy:'origin',credentials:'same-origin'})
  const geoapifyTile = basemap('configured-test-key').tiles![0]!
  expect(geoapifyTile).toContain('maps.geoapify.com')
  expect(mapRequest(geoapifyTile)).toEqual({url:geoapifyTile})
})
