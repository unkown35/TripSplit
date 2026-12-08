import { fireEvent, render, screen, within } from '@testing-library/react'
import { MemoryRouter, Outlet, Route, Routes } from 'react-router'
import { afterEach, expect, it, vi } from 'vitest'
import type { Leg, Stop, Trip } from '../trips/data'
import ItineraryPage from './ItineraryPage'

const { rpc } = vi.hoisted(() => ({ rpc: vi.fn() }))
vi.mock('../trips/data', async importOriginal => ({
  ...await importOriginal<typeof import('../trips/data')>(),
  tripClient: () => ({ rpc }),
}))
afterEach(() => rpc.mockReset())

const stops = ['Delhi', 'Jaipur', 'Pushkar', 'Udaipur'].map(place => ({
  id: place, place_name: place, arrival_at: null, departure_at: null,
  stay_minutes: null, notes: null, latitude: null, longitude: null,
})) as Stop[]
const legs = (['train', 'car_cab', 'bus'] as const).map((mode, index) => ({
  mode, from_stop_id: stops[index]!.id, to_stop_id: stops[index + 1]!.id,
})) as Leg[]
const trip = { id: 'trip', timezone: 'Asia/Kolkata', route_version: 7, start_date: '2026-12-08', end_date: '2026-12-13' } as Trip
const button = (name: string) => screen.getByRole('button', { name })
const step = (name: string) => fireEvent.click(button(name))
const field = (name: string, value: string) => fireEvent.change(screen.getByLabelText(name), { target: { value } })
const ordered = () => within(screen.getByRole('list', { name: 'Route stops' })).getAllByRole('heading').map(item => item.textContent)

function open(canEditRoute = true, canManage = false) {
  const refresh = vi.fn()
  const onRouteSaved = vi.fn()
  const context = { trip, stops, legs, canEditRoute, routeReady: true, refresh, onRouteSaved,
    canManage, viewerId:'a', members:[{ id:'a',displayName:'Aman' },{ id:'b',displayName:'Riya' }],
    attendance:{ response:{status:'ready', data:[
      { stop_id:'Jaipur', member_id:'a', preference:'attending', version:1, stop:{place_name:'Jaipur',archived_at:null} },
      { stop_id:'Old', member_id:'b', preference:'skipping', version:1, stop:{place_name:'Old station',archived_at:'2026-12-08'} },
    ]}, refresh } }
  render(<MemoryRouter><Routes><Route element={<Outlet context={context} />}>
    <Route index element={<ItineraryPage />} />
  </Route></Routes></MemoryRouter>)
  return { refresh, onRouteSaved }
}

it('shows compact attendance on the itinerary and lets an admin manage a traveller’s preference', async () => {
  const { refresh } = open(true,true)
  expect(within(screen.getByRole('list',{name:'Route stops'})).getByText('1 attending · 0 skipping · 1 undecided or unspecified')).toBeTruthy()
  expect(screen.getByText('Old station')).toBeTruthy()
  fireEvent.click(screen.getByText('Stop attendance',{selector:'strong'}))
  field('Itinerary stop','Jaipur')
  field('Traveller to manage','b')
  expect(screen.getByLabelText('Riya attendance')).toHaveProperty('value','')
  field('Riya attendance','skipping')
  rpc.mockResolvedValue({data:1,error:null})
  step('Save attendance')
  expect(await screen.findByText('Attendance saved.')).toBeTruthy()
  expect(rpc).toHaveBeenCalledWith('set_stop_attendance',{
    p_trip:'trip',p_stop:'Jaipur',p_member:'b',p_version:0,p_preference:'skipping',
  })
  expect(refresh).toHaveBeenCalledTimes(1)
})

it('requires both new modes after insertion and cancels without a request', async () => {
  open()
  step('Edit itinerary')
  step('Insert stop after Jaipur')
  field('Place name', 'Ajmer')
  step('Apply stop')
  expect(ordered()).toEqual(['Delhi', 'Jaipur', 'Ajmer', 'Pushkar', 'Udaipur'])
  expect(screen.getByLabelText('Delhi to Jaipur')).toHaveProperty('value', 'train')
  expect(screen.getByLabelText('Pushkar to Udaipur')).toHaveProperty('value', 'bus')
  step('Save route')
  expect((await screen.findByRole('alert')).textContent).toContain('Jaipur to Ajmer')
  field('Jaipur to Ajmer', 'walking')
  step('Save route')
  expect((await screen.findByRole('alert')).textContent).toContain('Ajmer to Pushkar')
  step('Cancel changes')
  expect(ordered()).toEqual(['Delhi', 'Jaipur', 'Pushkar', 'Udaipur'])
  expect(rpc).not.toHaveBeenCalled()
})

it('reorders via the move control and waits for explicit replacement modes', () => {
  open()
  step('Edit itinerary')
  const move = button('Move Pushkar up')
  move.focus()
  expect(document.activeElement).toBe(move)
  fireEvent.click(move)
  expect(ordered()).toEqual(['Delhi', 'Pushkar', 'Jaipur', 'Udaipur'])
  expect(screen.getByLabelText('Pushkar to Jaipur')).toHaveProperty('value', '')
  expect(within(screen.getByLabelText('Pushkar to Jaipur')).getAllByRole('option').map(option => option.getAttribute('value')))
    .toEqual(['', 'car_cab', 'bus', 'train', 'flight', 'bike_two_wheeler', 'walking'])
})

it('edits an endpoint with trip-local times and sends one plan with the derived duration', async () => {
  rpc.mockResolvedValue({ data: 8, error: null })
  const { onRouteSaved } = open()
  step('Edit itinerary')
  step('Edit Delhi')
  field('Place name', 'New Delhi')
  field('Planned arrival', '2026-12-08T09:30')
  field('Planned departure', '2026-12-08T10:45')
  field('Notes', 'Main entrance')
  expect(screen.getByLabelText('Stay in minutes')).toHaveProperty('disabled', true)
  step('Apply stop')
  expect(screen.getByText('1 h 15 min')).toBeTruthy()
  step('Save route')
  await screen.findByRole('heading', { name: 'Delhi' })
  expect(rpc).toHaveBeenCalledExactlyOnceWith('save_trip_route', expect.objectContaining({
    p_version: 7,
    p_plan: expect.objectContaining({
      stops: expect.arrayContaining([expect.objectContaining({
        id: 'Delhi', place_name: 'New Delhi', notes: 'Main entrance', stay_minutes: 75,
        arrival_at: '2026-12-08T04:00:00.000Z', departure_at: '2026-12-08T05:15:00.000Z',
      })]),
    }),
  }))
  expect(onRouteSaved).toHaveBeenCalledWith(8)
})

it('offers explicit conflict recovery and keeps the read-only timeline available', async () => {
  rpc.mockResolvedValue({ data: null, error: { code: '40001', message: 'The route changed. Reload before saving.' } })
  const { refresh } = open()
  step('Edit itinerary')
  step('Remove Jaipur')
  field('Delhi to Pushkar', 'bus')
  step('Save route')
  expect((await screen.findByRole('alert')).textContent).toContain('The route changed')
  expect(ordered()).toEqual(['Delhi', 'Pushkar', 'Udaipur'])
  step('Reload latest route')
  expect(refresh).toHaveBeenCalledOnce()
  step('Cancel changes')
  expect(ordered()).toEqual(['Delhi', 'Jaipur', 'Pushkar', 'Udaipur'])
})

it('renders a route for a retained participant without mutation controls', () => {
  open(false)
  expect(ordered()).toEqual(['Delhi', 'Jaipur', 'Pushkar', 'Udaipur'])
  expect(screen.queryByRole('button', { name: 'Edit itinerary' })).toBeNull()
  expect(screen.queryByRole('button', { name: 'Add stop' })).toBeNull()
})
