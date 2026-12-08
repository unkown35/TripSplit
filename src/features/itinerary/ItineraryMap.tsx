import { Component, lazy, Suspense, useMemo } from 'react'
import type { ReactNode } from 'react'
import type { Leg, Stop } from '../trips/data'
import { geoapifyKey } from './locations'
import { googleDirections, googlePlace, mapRoute } from './map-route'

const Canvas = lazy(() => import('./ItineraryMapCanvas'))

export class MapBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() { return { failed: true } }
  render() {
    return this.state.failed
      ? <p role="status">The map could not load. You can still use location names and coordinates.</p>
      : this.props.children
  }
}

export function ItineraryMap({ stops, legs, selected, select, open, toggle }: {
  stops: Stop[]; legs: Leg[]; selected: string | undefined; select: (id: string) => void
  open: boolean; toggle: () => void
}) {
  const route = useMemo(() => mapRoute(stops,legs),[stops,legs])
  const modeByLeg = new Map(legs.map(leg => [leg.from_stop_id+'/'+leg.to_stop_id,leg.mode]))
  const orderedModes = route.ordered.slice(1).flatMap((stop,index) => {
    const mode = modeByLeg.get(route.ordered[index]!.id+'/'+stop.id)
    return mode ? [mode] : []
  })
  const directions = googleDirections(route.ordered,orderedModes)
  const selectedStop = route.ordered.find(stop => stop.id === selected)
  return <section className="trip-panel route-map-panel" aria-label="Route map">
    <div className="trip-section-head">
      <h3>Route map</h3>
      {route.markers.length > 0 && <button className="action-link action-link--secondary"
        type="button" aria-expanded={open} aria-controls="trip-map" onClick={toggle}>
        {open ? 'Hide map' : 'Show map'}
      </button>}
    </div>
    {!route.markers.length ? <p className="trip-muted">Add coordinates to plot stops. You can place a pin when editing a stop.</p>
      : <p className="trip-muted">Dashed lines connect consecutive mapped stops schematically.</p>}
    {!!route.missing && <p className="trip-muted">{route.missing} {route.missing === 1 ? 'stop has' : 'stops have'} no coordinates. All stops remain in the timeline.</p>}
    {route.markers.length > 0 && <div id="trip-map">
      {open && <MapBoundary><Suspense fallback={<p role="status">Loading map…</p>}>
        <Canvas apiKey={geoapifyKey} route={route} selected={selected} select={select} />
      </Suspense></MapBoundary>}
    </div>}
    {selectedStop && <div className="route-map-controls">
      <p>Selected stop · <strong>{selectedStop.place_name}</strong></p>
      <a href={googlePlace(selectedStop)} target="_blank" rel="noreferrer">Open in Google Maps</a>
    </div>}
    {directions && route.ordered.length > 2 && <a href={directions} target="_blank" rel="noreferrer">Open all stops in Google Maps</a>}
  </section>
}
