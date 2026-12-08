import { lazy, Suspense, useState } from 'react'
import { MapBoundary } from './ItineraryMap'
import { geoapifyKey } from './locations'
import type { Coordinates } from './locations'

const Canvas = lazy(() => import('./ItineraryMapCanvas'))

export function MapPinPicker({ label, coordinates, nearby, confirm, cancel }: {
  label: string; coordinates: Coordinates | null | undefined; nearby: Coordinates | undefined
  confirm: (point: Coordinates) => void; cancel: () => void
}) {
  const [pin, setPin] = useState(coordinates ?? null)
  return <section className="location-pin-picker" aria-label={label+' pin'}>
    <p className="trip-muted">Pan and zoom, then select a location on the map.</p>
    <MapBoundary><Suspense fallback={<p role="status">Loading map…</p>}>
      <Canvas apiKey={geoapifyKey} center={coordinates ?? nearby} pin={pin} pick={setPin} />
    </Suspense></MapBoundary>
    {pin && <p className="trip-muted" role="status">{pin.latitude.toFixed(6)}, {pin.longitude.toFixed(6)}</p>}
    <div className="route-map-controls">
      <button className="action-link action-link--primary" type="button" disabled={!pin}
        onClick={() => { if (pin) confirm(pin) }}>Use this pin</button>
      <button className="action-link action-link--secondary" type="button" onClick={cancel}>Cancel pin</button>
    </div>
  </section>
}
