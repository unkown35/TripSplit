import { useEffect, useRef, useState } from 'react'
import { LngLatBounds, Map as LibreMap, Marker, NavigationControl, setWorkerUrl } from 'maplibre-gl'
import type { GeoJSONSource, LngLat, MapMouseEvent } from 'maplibre-gl'
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url'
import 'maplibre-gl/dist/maplibre-gl.css'
import type { mapRoute } from './map-route'
import { basemap, mapRequest } from './basemap'
import { validCoordinates } from './locations'
import type { Coordinates } from './locations'
import type { Mode } from '../trips/data'
import { modes } from '../trips/trip-input'
import './itinerary.css'

type Route = ReturnType<typeof mapRoute>

const modeColors: Record<Mode, string> = {
  car_cab: '#08736a', bus: '#7442a4', train: '#254f92', flight: '#216a8f',
  bike_two_wheeler: '#916019', walking: '#983c64',
}
const fitOptions = { padding: 48, maxZoom: 13, duration: 0 }
const markerClearance = 40

function routeBounds(markers: Route['markers']) {
  if (!markers.length) return undefined
  const bounds = new LngLatBounds()
  for (const marker of markers) bounds.extend(marker.coordinates)
  return bounds
}

function mapPoint(point: LngLat) {
  const { lat, lng } = point.wrap()
  if (validCoordinates(lat, lng)) return { latitude: Number(lat.toFixed(6)), longitude: Number(lng.toFixed(6)) }
}

export default function ItineraryMapCanvas({ apiKey, route, selected, select, center, pin, pick }: {
  apiKey: string | undefined; route?: Route; selected?: string | undefined; select?: (id: string) => void
  center?: Coordinates | undefined; pin?: Coordinates | null; pick?: (point: Coordinates) => void
}) {
  const element = useRef<HTMLDivElement>(null)
  const map = useRef<LibreMap>(null)
  const markerElements = useRef(new Map<string, HTMLButtonElement>())
  const initialRoute = useRef(route)
  const [initialView] = useState(() => {
    const bounds = route && routeBounds(route.markers)
    const position: [number, number] = center ? [center.longitude, center.latitude] : [0, 20]
    return bounds ? {bounds} : {center:position,zoom:center ? 10 : 2}
  })
  const [ready, setReady] = useState(false)
  const [failure, setFailure] = useState('')

  useEffect(() => {
    if (!element.current) return
    setWorkerUrl(workerUrl)
    let instance: LibreMap
    try {
      instance = new LibreMap({
        container: element.current, ...initialView, fitBoundsOptions: fitOptions, maxZoom: 19, scrollZoom: false,
        transformRequest: mapRequest,
        attributionControl: { compact: false },
        style: {
          version: 8,
          sources: {
            basemap: basemap(apiKey),
            route: { type:'geojson', data:{type:'FeatureCollection',features:[]} },
          },
          layers:[
            { id:'background',type:'background',paint:{'background-color':'#edf3ee'} },
            { id:'basemap',type:'raster',source:'basemap' },
            { id:'route',type:'line',source:'route',paint:{'line-color':['get','color'],'line-width':4,'line-dasharray':[2,2]} },
          ],
        },
      })
    } catch {
      Promise.resolve().then(() => setFailure('This browser could not start the interactive map.'))
      return
    }
    map.current = instance
    instance.addControl(new NavigationControl({showCompass:false}), 'top-right')
    const deadline = window.setTimeout(() => setFailure('Map loading is taking longer than expected. The itinerary and destination links are available.'), 12000)
    instance.on('load', () => {
      window.clearTimeout(deadline)
      setReady(true)
    })
    instance.on('error', () => setFailure('Map imagery may be unavailable. You can still use the itinerary and destination links.'))
    instance.on('webglcontextlost', () => setFailure('The browser lost its map graphics connection. Use the itinerary or reopen the map.'))
    instance.on('webglcontextrestored', () => setFailure(''))
    return () => {
      window.clearTimeout(deadline)
      map.current = null
      instance.remove()
    }
  }, [apiKey, initialView])

  useEffect(() => {
    const instance = map.current
    if (!ready || !instance || !route) return
    const source = instance.getSource<GeoJSONSource>('route')
    source?.setData({ type:'FeatureCollection', features:route.segments.map(segment => ({
      type:'Feature', properties:{color:modeColors[segment.mode]}, geometry:{type:'LineString',coordinates:[segment.from,segment.to]},
    })) })
    const nodes = new Map<string,HTMLButtonElement>()
    const markers = route.markers.map(point => {
      const node = document.createElement('button')
      node.type = 'button'
      node.className = 'route-map-marker'
      node.textContent = String(point.number)
      node.setAttribute('aria-label', `${point.number}. ${point.role} ${point.name}`)
      node.addEventListener('click', () => select?.(point.id))
      nodes.set(point.id,node)
      return new Marker({element:node}).setLngLat(point.coordinates).addTo(instance)
    })
    markerElements.current = nodes
    const updateMarkerTargets = () => {
      // MapLibre paints later markers on top. The named list can select every stop.
      const visible: ReturnType<LibreMap['project']>[] = []
      for (const marker of [...route.markers].reverse()) {
        const position = instance.project(marker.coordinates)
        const node = nodes.get(marker.id)!
        node.disabled = visible.some(point => point.dist(position) < markerClearance)
        if (!node.disabled) visible.push(position)
      }
    }
    const bounds = routeBounds(route.markers)
    if (route !== initialRoute.current && bounds) instance.fitBounds(bounds, fitOptions)
    updateMarkerTargets()
    instance.on('moveend', updateMarkerTargets)
    instance.on('resize', updateMarkerTargets)
    return () => {
      instance.off('moveend', updateMarkerTargets)
      instance.off('resize', updateMarkerTargets)
      markers.forEach(marker => marker.remove())
    }
  }, [ready, route, select])

  useEffect(() => {
    const instance = map.current
    if (!ready || !instance || !route) return
    for (const [id,node] of markerElements.current) node.setAttribute('aria-pressed', String(id === selected))
    const match = route.markers.find(marker => marker.id === selected)
    if (!match) return
    const point = instance.project(match.coordinates)
    const nearest = route.markers.reduce((gap, marker) => {
      if (marker.id === match.id) return gap
      const distance = instance.project(marker.coordinates).dist(point)
      return distance > 0 ? Math.min(distance, gap) : gap
    }, Infinity)
    const zoom = instance.getZoom()
    instance.easeTo({
      center: match.coordinates,
      zoom: nearest < markerClearance ? Math.min(instance.getMaxZoom(), zoom + Math.log2(56 / nearest)) : zoom,
      duration: 0,
    })
  }, [selected, route, ready])

  useEffect(() => {
    const instance = map.current
    if (!instance || !pick) return
    instance.getCanvas().style.cursor = 'crosshair'
    const choose = (event: MapMouseEvent) => {
      const point = mapPoint(event.lngLat)
      if (point) pick(point)
    }
    instance.on('click', choose)
    return () => { instance.off('click', choose) }
  }, [pick])

  useEffect(() => {
    if (!map.current || !pin) return
    const marker = new Marker().setLngLat([pin.longitude, pin.latitude]).addTo(map.current)
    return () => { marker.remove() }
  }, [pin])

  const labels = [...new Set(route?.segments.map(segment => segment.mode))]
  return <>
    <div className="route-map-canvas" ref={element} aria-label={pick ? 'Location pin map' : 'Interactive itinerary map'} />
    {failure ? <p role="status" className="trip-muted">{failure}</p>
      : !ready && <p role="status" className="trip-muted">Loading map…</p>}
    {ready && <div className="route-map-controls">
      {route && <button className="action-link action-link--secondary" type="button" onClick={() => {
        const bounds = routeBounds(route.markers)
        if (bounds) map.current?.fitBounds(bounds, fitOptions)
      }}>Fit to route</button>}
      {pick && <button className="action-link action-link--secondary" type="button" onClick={() => {
        const point = map.current && mapPoint(map.current.getCenter())
        if (point) pick(point)
      }}>Place pin at map center</button>}
      {!!labels.length && <ul className="route-map-legend trip-muted" aria-label="Transport modes">
        {labels.map(mode => <li key={mode}><span style={{ borderColor:modeColors[mode] }} />{modes[mode]}</li>)}
      </ul>}
      {!apiKey && <a href="https://www.openstreetmap.org/fixthemap" target="_blank" rel="noreferrer">Report a map issue</a>}
    </div>}
    {route && route.markers.length > 1 && <ul className="route-map-stop-index" aria-label="Select a mapped stop">
      {route.markers.map(stop => <li key={stop.id}>
        <button type="button" aria-pressed={stop.id === selected} onClick={() => select?.(stop.id)}>
          <span aria-hidden="true">{stop.number}</span>{stop.name}
        </button>
      </li>)}
    </ul>}
  </>
}
