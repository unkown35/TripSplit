import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter, Outlet, Route, Routes } from 'react-router'
import { afterEach, expect, it, vi } from 'vitest'
import { ExpenseForm } from './ExpenseForm'
import type { Expense } from './ledger'
import { eligibility } from './ledger'

const { rpc } = vi.hoisted(() => ({ rpc: vi.fn() }))
vi.mock('../trips/data', async importOriginal => ({
  ...await importOriginal<typeof import('../trips/data')>(), tripClient: () => ({ rpc }),
}))
afterEach(() => {
  rpc.mockReset()
  vi.useRealTimers()
})
const now=Date.parse('2026-12-09T13:00:00.712Z')
const members=[
  {id:'a',displayName:'Aman',effective_from:'2026-12-07T00:00:00Z',effective_until:null},
  {id:'b',displayName:'Riya',effective_from:'2026-12-07T00:00:00Z',effective_until:null},
  {id:'c',displayName:'Neha',effective_from:'2026-12-11T00:00:00Z',effective_until:null},
]
const trip={id:'trip',currency:'INR',timezone:'Asia/Kolkata'}
function form(expense?: Expense, canManage=false, suggestions=false) {
  vi.setSystemTime(now)
  const saved=vi.fn()
  render(<MemoryRouter><Routes><Route element={<Outlet context={{trip,
    members:[...members.map(member => member.id === 'b' ? { ...member, effective_from:'2026-12-09T13:00:00.700Z' } : member),
      ...(suggestions ? [{...members[0]!,id:'d',displayName:'Karan'}] : [])],
    stops:suggestions ? [{id:'jaipur',place_name:'Jaipur'},{id:'udaipur',place_name:'Udaipur'}] : [],
    legs:suggestions ? [{id:'rail',from_stop_id:'jaipur',to_stop_id:'udaipur',mode:'train'}] : [],
    attendance:suggestions ? {response:{status:'ready',data:[
      {stop_id:'jaipur',member_id:'a',preference:'attending'},
      {stop_id:'jaipur',member_id:'b',preference:'skipping'},
      {stop_id:'jaipur',member_id:'c',preference:'attending'},
    ]}} : undefined,
    now:now-15000,
    canManage,canEditRoute:true,viewerId:'a'}} />}>
    <Route index element={<ExpenseForm expense={expense} close={vi.fn()} saved={saved} />} />
  </Route></Routes></MemoryRouter>)
  return saved
}
const change=(label: string, value: string)=>fireEvent.change(screen.getByLabelText(label),{target:{value}})
const click=(label: string)=>fireEvent.click(screen.getByRole('button',{name:label}))

it('defaults to the viewer and selects only participants eligible at occurrence', async () => {
  rpc.mockResolvedValue({data:{id:'expense',version:1},error:null})
  const saved=form()
  expect(screen.getByLabelText('Payer')).toHaveProperty('value','a')
  expect(screen.getByRole('checkbox',{name:'Riya'})).toHaveProperty('checked',true)
  expect(screen.getByRole('checkbox',{name:'Neha'})).toHaveProperty('disabled',true)
  change('Title','Dinner')
  change('Amount (INR)','400.01')
  expect(screen.getByText('₹200.01')).toBeTruthy()
  expect(screen.getByText('₹200.00')).toBeTruthy()
  click('Save expense')
  await waitFor(() => expect(saved).toHaveBeenCalledWith('Expense added.'))
  expect(rpc).toHaveBeenCalledWith('write_trip_expense',expect.objectContaining({p_change:expect.objectContaining({
    financial:expect.objectContaining({amount_minor:'40001', payer_member_id:'a', occurred_at:'2026-12-09T13:00:00.712Z',
      participants:[{member_id:'a'},{member_id:'b'}]}),
  })}))
})

it('shows exact remainders and only sends a valid ledger allocation', async () => {
  rpc.mockResolvedValue({data:{id:'expense',version:1},error:null})
  form()
  change('Title','Dinner')
  change('Amount (INR)','1')
  change('Split type','exact')
  change('Share for Aman','0.60')
  click('Save expense')
  expect((await screen.findByRole('alert')).textContent).toContain('exactly match')
  expect(rpc).not.toHaveBeenCalled()
  change('Share for Riya','0.40')
  click('Save expense')
  await waitFor(() => expect(rpc).toHaveBeenCalledTimes(1))
  expect(rpc.mock.calls[0]![1].p_change.financial.participants).toEqual([{member_id:'a',amount_minor:'60'},{member_id:'b',amount_minor:'40'}])
})

it('preserves an earlier allocation during a metadata-only edit', async () => {
  rpc.mockResolvedValue({data:{id:'expense',version:2},error:null})
  const expense={id:'expense',version:1,title:'Original expense',amount_minor:'1001',category:'food',
    occurred_at:'2026-12-09T13:00:00.712Z',created_by_member_id:'a',payer_member_id:'a',split_type:'equal',
    shares:[{member_id:'c',amount_minor:'1001',override_reason:'Earlier approved booking',is_committed:true}],is_fixed:true} as Expense
  form(expense)
  expect(screen.getByText(/Saved admin override/)).toBeTruthy()
  change('Title','Updated description')
  click('Save expense')
  await waitFor(() => expect(rpc).toHaveBeenCalledTimes(1))
  expect(rpc.mock.calls[0]![1].p_change).not.toHaveProperty('financial')
})

it('requires an explicit warning and reason for an admin to select an ineligible member', () => {
  form(undefined,true)
  fireEvent.click(screen.getByRole('checkbox',{name:'Fixed cost or advance booking'}))
  fireEvent.click(screen.getByRole('checkbox',{name:'Neha'}))
  expect(screen.getByText('This charges a person outside their participation dates.')).toBeTruthy()
  expect(screen.getByLabelText(/Admin override reason for Neha/)).toHaveProperty('required',true)
})

it('keeps microsecond-accurate join and leave comparisons', () => {
  const member={effective_from:'2026-12-09T13:00:00.712001+00:00',effective_until:'2026-12-09T13:00:00.712999+00:00'}
  expect(eligibility(member,'2026-12-09T13:00:00.712Z')).toBe('Joined after this expense')
  expect(eligibility(member,'2026-12-09T13:00:00.712001Z')).toBe('Eligible on expense date')
  expect(eligibility(member,'2026-12-09T13:00:00.712999Z')).toBe('Left by the expense date')
})

it('shows attendance advice, retains unknown and manually selected travellers, and disables advice for legs and bookings', async () => {
  rpc.mockResolvedValue({data:{id:'expense',version:1},error:null})
  const saved=form(undefined,false,true)
  const location='Location (optional)'
  change(location,'leg/rail')
  expect(screen.queryByRole('button',{name:'Apply attendance suggestions'})).toBeNull()
  change(location,'stop/jaipur')
  expect(screen.getByText('Attending this stop · Recommended')).toBeTruthy()
  expect(screen.getByText('Skipping this stop · Review before including')).toBeTruthy()
  expect(screen.getByText('Stop attendance unknown · Review manually')).toBeTruthy()
  const person=(name:string)=>screen.getByRole('checkbox',{name})
  expect(person('Riya')).toHaveProperty('checked',true)
  click('Apply attendance suggestions')
  expect(person('Riya')).toHaveProperty('checked',false)
  expect(person('Karan')).toHaveProperty('checked',true)
  expect(person('Neha')).toHaveProperty('disabled',true)
  fireEvent.click(person('Riya'))
  fireEvent.click(person('Fixed cost or advance booking'))
  expect(screen.queryByRole('button',{name:'Apply attendance suggestions'})).toBeNull()
  expect(person('Riya')).toHaveProperty('checked',true)
  change('Title','Hotel')
  change('Amount (INR)','400.01')
  click('Save expense')
  await waitFor(() => expect(saved).toHaveBeenCalledWith('Expense added.'))
  expect(rpc.mock.calls[0]![1].p_change.financial).toMatchObject({
    is_fixed:true,participants:[{member_id:'a'},{member_id:'b'},{member_id:'d'}],
  })
})
