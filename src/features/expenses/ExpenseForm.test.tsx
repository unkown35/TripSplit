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
afterEach(() => rpc.mockReset())
const now=Date.parse('2026-12-09T13:00:00.712Z')
const members=[
  {id:'a',displayName:'Aman',effective_from:'2026-12-07T00:00:00Z',effective_until:null},
  {id:'b',displayName:'Riya',effective_from:'2026-12-07T00:00:00Z',effective_until:null},
  {id:'c',displayName:'Neha',effective_from:'2026-12-11T00:00:00Z',effective_until:null},
]
const trip={id:'trip',currency:'INR',timezone:'Asia/Kolkata'}
function form(expense?: Expense, canManage=false) {
  const saved=vi.fn()
  render(<MemoryRouter><Routes><Route element={<Outlet context={{trip,members,stops:[],legs:[],now,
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
  change('Amount (INR)','10.01')
  expect(screen.getByText('₹5.01')).toBeTruthy()
  expect(screen.getByText('₹5.00')).toBeTruthy()
  click('Save expense')
  await waitFor(() => expect(saved).toHaveBeenCalledWith('Expense added.'))
  expect(rpc).toHaveBeenCalledWith('write_trip_expense',expect.objectContaining({p_change:expect.objectContaining({
    financial:expect.objectContaining({amount_minor:'1001', payer_member_id:'a', occurred_at:'2026-12-09T13:00:00.712Z',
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
