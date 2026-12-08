import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, within } from '@testing-library/react'
import { MemoryRouter, Outlet, Route, Routes } from 'react-router'
import { afterEach, expect, it, vi } from 'vitest'
import AnalyticsPage from './AnalyticsPage'
import { SettlementDetails } from './SettlementDetails'
import { dateWindow, percentOf } from './report-data'
import type { FinancialReport } from './report-data'
import { CloseFinances } from './CloseFinances'

const { rpc }=vi.hoisted(()=>({rpc:vi.fn()}))
vi.mock('../trips/data',async importOriginal=>({
  ...await importOriginal<typeof import('../trips/data')>(),tripClient:()=>({rpc}),
}))
afterEach(()=>rpc.mockReset())
const base: FinancialReport={
  trip_id:'trip',name:'Rajasthan',currency:'INR',timezone:'Asia/Kolkata',start_date:'2026-12-08',end_date:'2026-12-13',
  closed_at:null,closed_by_member_id:null,report_final:false,algorithm_version:1,total_minor:'0',expense_count:'0',
  fixed_minor:'0',reconciled:true,baseline_transfers:0,members:[],categories:[],days:[],locations:[],
}

function page(element:React.ReactNode, refresh=vi.fn()) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  render(<QueryClientProvider client={client}><MemoryRouter><Routes>
    <Route element={<Outlet context={{trip:{id:'trip'},viewerId:'r',canManage:true,refresh}} />}>
      <Route index element={element} />
    </Route>
    <Route path="/trips/trip/analytics" element={<h2>Final report route</h2>} />
  </Routes></MemoryRouter></QueryClientProvider>)
  return refresh
}

it('renders valid empty analytics and zero category percentages', async()=>{
  rpc.mockResolvedValue({data:base,error:null})
  page(<AnalyticsPage />)
  expect(await screen.findByText('There are no expenses in this ledger yet.')).toBeTruthy()
  expect(screen.getByText('No spending in this date range.')).toBeTruthy()
  expect(within(screen.getByRole('list',{name:'Category totals'})).getAllByRole('listitem')).toHaveLength(6)
  expect(document.querySelector('.finance-chart')).toBeNull()
  expect(screen.queryByRole('button',{name:'Print / Save as PDF'})).toBeNull()
})

it('prints only from the final report and includes spending outside the chart window',async()=>{
  const print=vi.spyOn(window,'print').mockImplementation(()=>{})
  rpc.mockResolvedValue({data:{
    ...base,report_final:true,closed_at:'2026-12-14T05:30:00Z',closed_by_member_id:'a',
    expense_count:'2',total_minor:'40001',baseline_transfers:1,
    days:[{day:'2026-10-02',amount_minor:'10000'},{day:'2026-12-12',amount_minor:'30001'}],
    members:[
      {id:'a',name:'Aman',status:'Active',role:'admin',paid_minor:'40001',share_minor:'20000',net_minor:'20001'},
      {id:'r',name:'Riya',status:'Active',role:'member',paid_minor:'0',share_minor:'20001',net_minor:'-20001'},
    ],
  } satisfies FinancialReport,error:null})
  try {
    page(<AnalyticsPage />)
    fireEvent.click(await screen.findByRole('button',{name:'Print / Save as PDF'}))
    expect(print).toHaveBeenCalledOnce()
    const daily=document.querySelector('.finance-print-only')!
    expect(daily.textContent).toContain('2 Oct 2026₹100.00')
    expect(daily.textContent).toContain('12 Dec 2026₹300.01')
    expect(screen.getByRole('table',{name:'Individual financial positions'}).textContent).toContain('₹400.01')
    expect(screen.getByRole('button',{name:'Copy: Riya pays Aman ₹200.01'})).toBeTruthy()
  } finally {
    print.mockRestore()
  }
})

it('presents saved final metadata and an exact settlement with a sourced baseline',()=>{
  const financial: FinancialReport={...base,report_final:true,expense_count:'1',total_minor:'490000',baseline_transfers:4,
    members:[
      {id:'a',name:'Aman',status:'Active',role:'admin',paid_minor:'490000',share_minor:'0',net_minor:'490000'},
      {id:'r',name:'Riya',status:'Departed',role:'member',paid_minor:'0',share_minor:'490000',net_minor:'-490000'},
    ],
  }
  page(<SettlementDetails report={financial} />)
  expect(screen.getByText('Exact minimum')).toBeTruthy()
  expect(screen.getByText('Pay Aman ₹4,900.00')).toBeTruthy()
  expect(screen.getByText(/4 original obligations/).textContent).toContain('1 proposed transfer')
  expect(screen.getByText(/3 fewer/)).toBeTruthy()
})

it('bounds long date ranges and preserves zero days and exact displayed percentages',()=>{
  const rows=dateWindow('2026-12-01','2099-12-31',[{day:'2026-12-03',amount_minor:'17'}])
  expect(rows).toHaveLength(31)
  expect(rows.slice(0,3)).toEqual([{day:'2026-12-01',amount_minor:'0'},{day:'2026-12-02',amount_minor:'0'},
    {day:'2026-12-03',amount_minor:'17'}])
  expect(dateWindow('2026-12-31','2027-01-02',[]).at(-1)?.day).toBe('2027-01-02')
  expect(percentOf('7','0')).toBe('0%')
  expect(percentOf('1','3')).toBe('33.3%')
})

it('sends closure only after explicit confirmation and opens the report',async()=>{
  const prototype=HTMLDialogElement.prototype
  Object.defineProperties(prototype,{
    showModal:{value:function(this:HTMLDialogElement) { this.open=true },configurable:true},
    close:{value:function(this:HTMLDialogElement) { this.open=false },configurable:true},
  })
  try {
    rpc.mockResolvedValue({data:'2026-12-14T05:30:00Z',error:null})
    const refresh=page(<CloseFinances />)
    fireEvent.click(screen.getByRole('button',{name:'Close trip finances'}))
    expect(screen.getByRole('dialog',{name:'Close trip finances?'})).toBeTruthy()
    expect(rpc).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole('button',{name:'Cancel'}))
    expect(rpc).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole('button',{name:'Close trip finances'}))
    fireEvent.click(screen.getByRole('button',{name:'Confirm closure'}))
    expect(await screen.findByRole('heading',{name:'Final report route'})).toBeTruthy()
    expect(rpc).toHaveBeenCalledExactlyOnceWith('close_trip_finances',{p_trip:'trip',p_request:expect.any(String)})
    expect(refresh).toHaveBeenCalledOnce()
  } finally {
    Reflect.deleteProperty(prototype,'showModal')
    Reflect.deleteProperty(prototype,'close')
  }
})
