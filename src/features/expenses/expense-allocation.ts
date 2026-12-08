import { equalShares, parseMinor } from '../../lib/money'
import type { Currency } from '../trips/data'
import type { Split } from './ledger'

export type ExpenseSelection = { exact: string; reason: string }

export function previewExpenseAllocation(
  amount: string,
  currency: Currency,
  split: Split,
  selections: [string, ExpenseSelection][],
) {
  let total: bigint | undefined
  let shares = new Map<string, bigint>()
  let error = ''
  try {
    total = parseMinor(amount, currency)
    if (split === 'equal') {
      shares = equalShares(total, selections.map(([id]) => id))
    } else {
      if (!selections.length) throw new Error('Select at least one participant.')
      shares = new Map(selections.map(([id, selection]) => [id, parseMinor(selection.exact, currency, true)]))
    }
  } catch (cause) {
    error = cause instanceof Error ? cause.message : 'Check the allocation.'
  }
  const allocated = [...shares.values()].reduce((sum, share) => sum + share, 0n)
  const remaining = total === undefined ? null : total - allocated
  return { total, shares, allocated, remaining, error }
}
