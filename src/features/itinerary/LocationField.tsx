import { useEffect, useId, useRef, useState } from 'react'
import type { Ref } from 'react'
import { geoapifyKey, lookupPlaces } from './locations'
import type { Coordinates, Place } from './locations'
import { MapPinPicker } from './MapPinPicker'
import './location.css'

export function LocationField({ label, name, initial = '', inputRef, onPlace, coordinates, nearby, className = '' }: {
  label: string; name: string; initial?: string; inputRef?: Ref<HTMLInputElement>
  onPlace: (place: Coordinates | null) => void; coordinates?: Coordinates | null; nearby?: Coordinates | undefined; className?: string
}) {
  const id = useId()
  const [value, setValue] = useState(initial)
  const [search, setSearch] = useState('')
  const [focused, setFocused] = useState(false)
  const [active, setActive] = useState(-1)
  const [pinOpen, setPinOpen] = useState(false)
  const pinToggle = useRef<HTMLButtonElement>(null)
  const [reply, setReply] = useState<{ text: string; places?: Place[] }>()
  const key = geoapifyKey
  const eligible = !!key && focused && search.trim().length >= 3
  const current = eligible && reply?.text === search ? reply : undefined
  const places = current?.places ?? []

  useEffect(() => {
    if (!eligible || !key) return
    const controller = new AbortController()
    const timer = window.setTimeout(() => {
      void lookupPlaces(search, key, controller.signal).then(
        places => { if (!controller.signal.aborted) setReply({ text: search, places }) },
        () => { if (!controller.signal.aborted) setReply({ text: search }) },
      )
    }, 350)
    return () => {
      clearTimeout(timer)
      controller.abort()
    }
  }, [search, eligible, key])

  function choose(place: Place) {
    setValue(place.label)
    setSearch('')
    setActive(-1)
    onPlace(place)
  }
  function closePin() {
    setPinOpen(false)
    pinToggle.current?.focus()
  }
  const status = eligible && (!current ? 'Finding places…' : !current.places
    ? 'Suggestions are unavailable. You can enter the place manually.' : !places.length ? 'No suggestions found. You can enter the place manually.' : '')
  return <div className={`location-field ${className}`}>
    <label className="trip-field" htmlFor={id}>{label}</label>
    <input id={id} ref={inputRef} className="location-input" name={name} value={value} maxLength={180} required
      autoComplete="off" role={key ? 'combobox' : undefined} aria-autocomplete={key ? 'list' : undefined}
      aria-expanded={key ? !!places.length : undefined} aria-controls={places.length ? id+'-list' : undefined}
      aria-activedescendant={places[active] ? id+'-'+active : undefined}
      onFocus={() => setFocused(true)}
      onBlur={() => { setFocused(false); setActive(-1) }}
      onChange={event => {
        setValue(event.target.value)
        setSearch(event.target.value)
        setActive(-1)
        setPinOpen(false)
        onPlace(null)
      }}
      onKeyDown={event => {
        if (event.key === 'Escape' && search) {
          event.preventDefault()
          setSearch('')
          setActive(-1)
        }
        if (!places.length) return
        if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
          event.preventDefault()
          const delta = event.key === 'ArrowDown' ? 1 : -1
          setActive(previous => previous < 0 ? (delta > 0 ? 0 : places.length-1) : (previous+delta+places.length)%places.length)
        }
        if (event.key === 'Enter' && places[active]) {
          event.preventDefault()
          choose(places[active]!)
        }
      }} />
    {status && <p className="trip-muted" role="status">{status}</p>}
    {!!places.length && <div className="location-suggestions">
      <ul id={id+'-list'} role="listbox" aria-label={label+' suggestions'}>
        {places.map((place, index) => (
          <li id={id+'-'+index} key={JSON.stringify(place)} role="option" aria-selected={active === index}
            onMouseDown={event => event.preventDefault()} onClick={() => choose(place)}>{place.label}</li>
        ))}
      </ul>
      <p className="trip-muted"><a href="https://www.geoapify.com/" target="_blank" rel="noreferrer">Geoapify</a>
        {' · '}<a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">© OpenStreetMap contributors</a></p>
    </div>}
    <div className="location-pin-actions">
      <button ref={pinToggle} type="button" className="action-link action-link--secondary" disabled={!value.trim()}
        aria-label={label+': '+(coordinates ? 'Adjust map pin' : 'Place a pin on map')}
        aria-expanded={pinOpen} aria-controls={id+'-pin'}
        onClick={() => setPinOpen(open => !open)}>{coordinates ? 'Adjust map pin' : 'Place a pin on map'}</button>
      {coordinates && <span className="trip-muted">Coordinates set</span>}
    </div>
    <div id={id+'-pin'} hidden={!pinOpen}>
      {pinOpen && <MapPinPicker label={label} coordinates={coordinates} nearby={nearby} confirm={point => {
        onPlace(point)
        closePin()
      }} cancel={closePin} />}
    </div>
  </div>
}
