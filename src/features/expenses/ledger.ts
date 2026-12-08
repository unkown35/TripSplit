import { useCallback } from 'react'
import type { Database, Json } from '../../lib/supabase/database.types'
import { result, tripClient } from '../trips/data'
import type { Currency, Membership, Mode } from '../trips/data'
import { useTripQuery } from '../trips/trip-queries'

type Tables = Database['public']['Tables']
export type Category = Database['public']['Enums']['expense_category']
export type Split = Database['public']['Enums']['expense_split']
export const categories: Record<Category, string> = {
  stay: 'Stay', food: 'Food', transport: 'Transport', activities: 'Activities', shopping: 'Shopping', other: 'Other',
}

export type Share = Omit<Tables['expense_shares']['Row'], 'amount_minor'> & { amount_minor: string }
export type Expense = Omit<Tables['expenses']['Row'], 'amount_minor'> & {
  amount_minor: string
  location_name: string | null
  location_archived: boolean
  location_mode: Mode | null
  shares: Share[]
}
export type Balance = { member_id: string; paid_minor: string; share_minor: string; net_minor: string }
export type Ledger = { total_minor: string; currency: Currency; expenses: Expense[]; balances: Balance[] }

export function useTripLedger(trip: string, filter: Json) {
  const read = useCallback(async () => {
    const response = await tripClient().rpc('read_trip_ledger', { p_trip: trip, p_filter: filter })
    return response.error?.code === 'PGRST202' ? null : result(response) as Ledger
  }, [trip, filter])
  return useTripQuery(trip, 'ledger', read, filter)
}

function instant(value: string) {
  const millis = Date.parse(value)
  const remainder = /\.(\d+)(?:Z|[+-])/i.exec(value)?.[1]?.padEnd(6, '0').slice(3, 6) ?? '0'
  return BigInt(millis) * 1000n + BigInt(remainder)
}

export function eligibility(member: Pick<Membership, 'effective_from' | 'effective_until'>, occurred: string | null) {
  if (!occurred) return 'Choose an expense date'
  const time = instant(occurred)
  if (instant(member.effective_from) > time) return 'Joined after this expense'
  if (member.effective_until && instant(member.effective_until) <= time) return 'Left by the expense date'
  return 'Eligible on expense date'
}

export const expenseTime = (value: string, zone: string) => new Intl.DateTimeFormat('en-IN', {
  timeZone: zone, dateStyle: 'medium', timeStyle: 'short',
}).format(new Date(value))
