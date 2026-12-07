import { fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router'
import { expect, it, vi } from 'vitest'
import { CreateTripPage, JoinTripPage } from './TripPages'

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
