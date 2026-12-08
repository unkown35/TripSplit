import { useCallback } from 'react'
import type { Category } from '../expenses/ledger'
import { result, tripClient } from '../trips/data'
import type { Currency, Mode } from '../trips/data'
import { useTripQuery } from '../trips/trip-queries'

type Amount = {amount_minor: string}
export type ReportMember = {
  id: string; name: string; role: string; status: string; paid_minor: string; share_minor: string; net_minor: string
}
export type FinancialReport = {
  trip_id: string; name: string; currency: Currency; timezone: string; start_date: string; end_date: string
  closed_at: string | null; closed_by_member_id: string | null; report_final: boolean; algorithm_version: number
  total_minor: string; expense_count: string; fixed_minor: string; reconciled: boolean; baseline_transfers: number
  members: ReportMember[]
  categories: (Amount & {category: Category})[]
  days: (Amount & {day: string})[]
  locations: (Amount & {kind:'stop'|'leg'|'unassigned'; id:string|null; label:string; archived:boolean; mode:Mode|null})[]
}

export function useFinancialReport(trip: string) {
  const read=useCallback(async ()=>{
    const response=await tripClient().rpc('read_trip_financials',{p_trip:trip})
    return response.error?.code==='PGRST202' ? null : result(response) as FinancialReport
  },[trip])
  return useTripQuery(trip, 'report', read)
}

export function moveDate(day:string, diff:number) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return null
  const date=new Date(day+'T00:00:00Z')
  date.setUTCDate(date.getUTCDate()+diff)
  if (!Number.isFinite(date.valueOf()) || date.getUTCFullYear()<1 || date.getUTCFullYear()>9999) return null
  return date.toISOString().slice(0,10)
}

export function dateWindow(start:string,end:string,days:FinancialReport['days'],size=31) {
  const amounts=new Map(days.map(day=>[day.day,day.amount_minor]))
  const rows: FinancialReport['days']=[]
  let day:string|null=start
  for (let i=0;i<size && day!==null && day<=end;i++){
    rows.push({day,amount_minor:amounts.get(day)??'0'})
    day=moveDate(day,1)
  }
  return rows
}

export function displayDate(day:string) {
  const date=new Date(day+'T00:00:00Z')
  return Number.isFinite(date.valueOf()) ? new Intl.DateTimeFormat('en-IN',{dateStyle:'medium',timeZone:'UTC'}).format(date) : day
}

export function percentOf(amount:string,total:string) {
  const whole=BigInt(total)
  if (whole===0n) return '0%'
  const tenths=(BigInt(amount)*1000n+whole/2n)/whole
  return tenths/10n+'.'+tenths%10n+'%'
}
