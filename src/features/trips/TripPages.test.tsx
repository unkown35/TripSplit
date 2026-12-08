import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, within } from '@testing-library/react'
import { MemoryRouter, Outlet, Route, Routes } from 'react-router'
import { expect, it, vi } from 'vitest'
import { CreateTripPage, JoinTripPage } from './TripPages'
import { TripOverviewPage, TripSettingsPage } from './TripWorkspace'
import DemoPage from './DemoPage'

const { rpc } = vi.hoisted(() => ({ rpc: vi.fn() }))
vi.mock('./data', async importOriginal => ({
  ...await importOriginal<typeof import('./data')>(),
  tripClient: () => ({ rpc }),
}))

it('sends validated trip fields and renders the successful trip destination', async () => {
  rpc.mockResolvedValueOnce({ data: 'created-trip', error: null })
  render(<MemoryRouter initialEntries={['/trips/new']}><Routes>
    <Route path="/trips/new" element={<CreateTripPage />} />
    <Route path="/trips/:id" element={<h1>Created trip</h1>} />
  </Routes></MemoryRouter>)
  const inputs = { 'Trip name': 'Weekend', Origin: 'Delhi', Destination: 'Jaipur',
    'Start date': '2026-12-08', 'End date': '2026-12-09', 'Budget (optional)': '1250.50' }
  for (const [label, value] of Object.entries(inputs)) fireEvent.change(screen.getByLabelText(label), { target: { value } })
  fireEvent.click(screen.getByRole('button', { name: 'Create trip' }))
  expect(await screen.findByRole('heading', { name: 'Created trip' })).toBeTruthy()
  expect(rpc).toHaveBeenCalledWith('create_trip', expect.objectContaining({
    p_request: expect.any(String),
    p_details: expect.objectContaining({ name: 'Weekend', origin: 'Delhi', destination: 'Jaipur', currency: 'INR', budget_minor: '125050', mode: 'train' }),
  }))
})

it('surfaces revoked or expired invitation errors and keeps the join form editable', async () => {
  rpc.mockResolvedValueOnce({ data: { status: 'invalid' }, error: null })
  render(<MemoryRouter><JoinTripPage /></MemoryRouter>)
  fireEvent.change(screen.getByLabelText('Join code or link'), { target: { value: '0123-ABCD-4567-EF89' } })
  fireEvent.click(screen.getByRole('button', { name: 'Join trip' }))
  expect((await screen.findByRole('alert')).textContent).toContain('expired, revoked')
  expect(rpc).toHaveBeenCalledWith('redeem_trip_invite', { p_credential: '0123abcd4567ef89' })
})

it('keeps a settings draft and blocks a save against a newer server version', async () => {
  rpc.mockResolvedValue({ data: [], error: null })
  const client = new QueryClient()
  const page = (name: string, version: number) =>
    <QueryClientProvider client={client}><MemoryRouter><Routes>
      <Route element={<Outlet context={{
        trip: { id: 'trip', name, version, currency: 'INR', timezone: 'Asia/Kolkata',
          start_date: '2026-12-08', end_date: '2026-12-09', budget_minor: null },
        canManage: true, now: Date.now(), refresh: vi.fn(),
      }} />}>
        <Route index element={<TripSettingsPage />} />
      </Route>
    </Routes></MemoryRouter></QueryClientProvider>
  const view = render(page('Original',1))
  await screen.findByRole('heading',{name:'Invitations'})
  fireEvent.change(screen.getByLabelText('Trip name'),{target:{value:'My unsaved name'}})
  view.rerender(page('Remote name',2))
  expect(screen.getByLabelText('Trip name')).toHaveProperty('value','My unsaved name')
  expect(screen.getByRole('button',{name:'Save settings'})).toHaveProperty('disabled',true)
  fireEvent.click(screen.getByRole('button',{name:'Reload settings fields'}))
  expect(screen.getByLabelText('Trip name')).toHaveProperty('value','Remote name')
  expect(screen.getByRole('button',{name:'Save settings'})).toHaveProperty('disabled',false)
})

it('opens the persistent evaluator copy only after an explicit request', async () => {
  rpc.mockClear()
  rpc.mockResolvedValueOnce({data:'demo-trip',error:null})
  render(<MemoryRouter><Routes>
    <Route index element={<DemoPage/>} />
    <Route path="/trips/demo-trip" element={<h1>Demo workspace</h1>} />
  </Routes></MemoryRouter>)
  expect(rpc).not.toHaveBeenCalled()
  fireEvent.click(screen.getByRole('button',{name:'Open my demo'}))
  expect(await screen.findByRole('heading',{name:'Demo workspace'})).toBeTruthy()
  expect(rpc).toHaveBeenCalledWith('open_evaluator_demo',{p_fresh:false,p_request:expect.any(String)})
})

it('puts the authoritative ledger before the full five-stop route and keeps the remainder visible', async () => {
  rpc.mockImplementation(async (name: string) => ({ error: null, data: name === 'read_trip_ledger' ? {
    total_minor: '1260000', expenses: [], balances: [
      { member_id: 'aman', paid_minor: '900000', share_minor: '410000', net_minor: '490000' },
    ],
  } : [] }))
  const places = ['Delhi', 'Jaipur', 'Ajmer', 'Pushkar', 'Udaipur']
  const stops = places.map((place_name, position) => ({ id: String(position), place_name, position, arrival_at: null }))
  const legs = stops.slice(1).map((stop, index) => ({ from_stop_id: stops[index]!.id, to_stop_id: stop.id, mode: 'train' }))
  render(<QueryClientProvider client={new QueryClient()}><MemoryRouter><Routes>
    <Route element={<Outlet context={{
      trip: { id: 'trip', currency: 'INR', budget_minor: 1500000, status: 'open' }, stops, legs, members: [],
      viewerId: 'aman', now: Date.now(), canEditRoute: false,
    }} />}><Route index element={<TripOverviewPage />} /></Route>
  </Routes></MemoryRouter></QueryClientProvider>)
  expect(await screen.findByText('₹12,600.00')).toBeTruthy()
  expect(screen.getByText('₹4,100.00')).toBeTruthy()
  expect(screen.getByText('₹4,900.00')).toBeTruthy()
  expect(screen.getByText('₹2,400.00')).toBeTruthy()
  const preview = screen.getByRole('list', { name: 'Route preview' })
  expect(within(preview).getAllByRole('listitem').map(item => item.querySelector('strong')?.textContent)).toEqual(places)
  expect(screen.getByRole('heading', { name: 'Trip finances' }).compareDocumentPosition(preview)
    & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  rpc.mockReset()
})
