import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { LocationField } from './LocationField'
import type { Coordinates } from './locations'

vi.mock('./locations', async importOriginal => ({
  ...await importOriginal<typeof import('./locations')>(),
  geoapifyKey: 'synthetic-map-key-for-test',
}))
vi.mock('./ItineraryMapCanvas', () => ({
  default: ({ pick }: { pick: (point: Coordinates) => void }) =>
    <button type="button" onClick={() => pick({latitude:26.9124,longitude:75.7873})}>Drop test pin</button>,
}))
afterEach(() => vi.unstubAllGlobals())

it('debounces typed places and commits only an explicitly selected keyboard result', async () => {
  const fetchMock = vi.fn(async () => Response.json({results:[
    {formatted:'Jaipur, Rajasthan, India',lat:26.91,lon:75.79},
    {formatted:'Bad data',lat:198,lon:1},
  ]}))
  vi.stubGlobal('fetch',fetchMock)
  const onPlace=vi.fn()
  render(<LocationField name="place" label="Place" onPlace={onPlace}/>)
  const input=screen.getByRole('combobox',{name:'Place'})
  fireEvent.focus(input)
  fireEvent.change(input,{target:{value:'Jai'}})
  fireEvent.change(input,{target:{value:'Jaipur'}})
  await screen.findByRole('option',{name:'Jaipur, Rajasthan, India'})
  expect(fetchMock).toHaveBeenCalledTimes(1)
  expect(fetchMock.mock.calls[0]).toEqual([expect.stringContaining('text=Jaipur'),expect.objectContaining({credentials:'omit'})])
  expect(onPlace).not.toHaveBeenCalledWith(expect.objectContaining({latitude:26.91}))
  fireEvent.keyDown(input,{key:'ArrowDown'})
  fireEvent.keyDown(input,{key:'Enter'})
  expect(input).toHaveProperty('value','Jaipur, Rajasthan, India')
  expect(onPlace).toHaveBeenLastCalledWith({label:'Jaipur, Rajasthan, India',latitude:26.91,longitude:75.79})
  fireEvent.change(input,{target:{value:'Pink City'}})
  expect(onPlace).toHaveBeenLastCalledWith(null)
})

it('cancels a superseded request and preserves the manual value when the provider rejects a request', async () => {
  const signals: AbortSignal[] = []
  vi.stubGlobal('fetch',vi.fn((_url:string,opts:{signal:AbortSignal}) => {
    signals.push(opts.signal)
    return signals.length === 1 ? new Promise(() => {}) : Promise.resolve(new Response(null,{status:429}))
  }))
  render(<LocationField name="place" label="Place" onPlace={vi.fn()}/>)
  const input=screen.getByRole('combobox')
  fireEvent.focus(input)
  fireEvent.change(input,{target:{value:'Ajmer'}})
  await waitFor(()=>expect(signals).toHaveLength(1))
  fireEvent.change(input,{target:{value:'Pushkar road'}})
  expect(signals[0]?.aborted).toBe(true)
  expect(await screen.findByText(/You can enter the place manually/)).toBeTruthy()
  expect(input).toHaveProperty('value','Pushkar road')
})

it('applies a map pin only on confirmation and preserves the typed place name', async () => {
  const onPlace = vi.fn()
  render(<LocationField name="place" label="Place" initial="Pink City" onPlace={onPlace} />)
  const toggle = screen.getByRole('button',{name:/place a pin on map/i})
  fireEvent.click(toggle)
  expect(toggle.getAttribute('aria-expanded')).toBe('true')
  expect(screen.getByRole('button',{name:'Use this pin'})).toHaveProperty('disabled',true)
  fireEvent.click(await screen.findByRole('button',{name:'Drop test pin'}))
  expect(onPlace).not.toHaveBeenCalled()
  fireEvent.click(screen.getByRole('button',{name:'Cancel pin'}))
  expect(onPlace).not.toHaveBeenCalled()
  expect(toggle.getAttribute('aria-expanded')).toBe('false')
  expect(document.activeElement).toBe(toggle)
  fireEvent.click(toggle)
  fireEvent.click(await screen.findByRole('button',{name:'Drop test pin'}))
  fireEvent.click(screen.getByRole('button',{name:'Use this pin'}))
  expect(onPlace).toHaveBeenCalledExactlyOnceWith({latitude:26.9124,longitude:75.7873})
  expect(document.activeElement).toBe(toggle)
  expect(screen.getByRole('combobox',{name:'Place'})).toHaveProperty('value','Pink City')
})
