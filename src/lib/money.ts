import type { Database } from './supabase/database.types'

type Currency = Database['public']['Enums']['trip_currency']
export const maxExpenseMinor = 9_007_199_254_740_991n

export function decimalPlaces(currency: Currency) {
  if (currency === 'KWD') return 3
  return ['JPY', 'KRW', 'VND'].includes(currency) ? 0 : 2
}

export function parseMinor(text: string, currency: Currency, allowZero = false) {
  const places = decimalPlaces(currency)
  const parts = /^(\d{1,16})(?:\.(\d{1,3}))?$/.exec(text.trim())
  if (!parts || (parts[2]?.length ?? 0) > places) {
    throw new Error(places ? `Enter an amount with up to ${places} decimal places for ${currency}.` : `Enter a whole amount for ${currency}.`)
  }
  const amount = BigInt(parts[1]! + (parts[2] ?? '').padEnd(places, '0'))
  if (!allowZero && amount === 0n) throw new Error('The expense amount must be greater than zero.')
  if (amount > maxExpenseMinor) throw new Error('That amount is above the supported limit.')
  return amount
}

export function minorInput(amount: string | bigint, currency: Currency) {
  const value = BigInt(amount)
  const places = decimalPlaces(currency)
  const digits = (value < 0n ? -value : value).toString().padStart(places+1, '0')
  return (value < 0n ? '-' : '') + (places ? digits.slice(0,-places) + '.' + digits.slice(-places) : digits)
}

export function formatMinor(amount: string | bigint, currency: Currency) {
  const [whole, fraction] = minorInput(amount, currency).split('.')
  const number = whole === '-0' ? -0 : BigInt(whole!)
  return new Intl.NumberFormat('en-IN', { style: 'currency', currency })
    .formatToParts(number).map(part => part.type === 'fraction' ? fraction : part.value).join('')
}

export function equalShares(total: bigint, memberIds: string[]) {
  if (total <= 0n || total > maxExpenseMinor) throw new Error('Enter a supported positive expense amount.')
  if (!memberIds.length) throw new Error('Select at least one participant.')
  if (new Set(memberIds).size !== memberIds.length) throw new Error('Select each participant only once.')
  const count = BigInt(memberIds.length)
  const base = total / count
  const remainder = total % count
  return new Map([...memberIds].sort().map((id, index) => [id, base + (BigInt(index) < remainder ? 1n : 0n)]))
}
