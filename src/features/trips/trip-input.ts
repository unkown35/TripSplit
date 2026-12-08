import type { Currency, Membership, Mode, Trip } from './data'

export const currencies = [
  'AED', 'AUD', 'CAD', 'CHF', 'CNY', 'EUR', 'GBP', 'HKD', 'IDR', 'INR',
  'JPY', 'KRW', 'KWD', 'NZD', 'SGD', 'THB', 'USD', 'VND',
] satisfies Currency[]
export const modes: Record<Mode, string> = {
  car_cab: 'Car or cab', bus: 'Bus', train: 'Train', flight: 'Flight', bike_two_wheeler: 'Bike or two-wheeler', walking: 'Walking',
}
export const zones = ['Asia/Kolkata', 'UTC', ...Intl.supportedValuesOf('timeZone').filter(zone => zone !== 'Asia/Kolkata' && zone !== 'UTC')]

function precision(currency: Currency) {
  return new Intl.NumberFormat('en', { style: 'currency', currency }).resolvedOptions().maximumFractionDigits ?? 2
}

export function parseBudget(value: string, currency: Currency) {
  if (!value.trim()) return null
  const decimals = precision(currency)
  const match = /^(\d{1,16})(?:\.(\d{1,3}))?$/.exec(value.trim())
  if (!match || (match[2]?.length ?? 0) > decimals) throw new Error(`Enter a budget with up to ${decimals} decimal places for ${currency}.`)
  const exact = BigInt(match[1]! + (match[2] ?? '').padEnd(decimals, '0'))
  if (exact > BigInt(Number.MAX_SAFE_INTEGER)) throw new Error('That budget is above the supported limit.')
  return exact.toString()
}

export function budgetInput(trip: Trip) {
  if (trip.budget_minor === null) return ''
  const decimals = precision(trip.currency)
  const digits = String(trip.budget_minor).padStart(decimals + 1, '0')
  return decimals ? digits.slice(0, -decimals) + '.' + digits.slice(-decimals) : digits
}

const value = (form: FormData, field: string) => String(form.get(field) ?? '').trim()

export function tripDetails(form: FormData) {
  const name = value(form, 'name')
  const start = value(form, 'start_date')
  const end = value(form, 'end_date')
  const currency = currencies.find(item => item === value(form, 'currency'))
  const timezone = value(form, 'timezone')
  if (!name || name.length > 120 || /\p{Cc}/u.test(name)) throw new Error('Enter a trip name of up to 120 characters.')
  if (!/^\d{4}-\d{2}-\d{2}$/.test(start) || !/^\d{4}-\d{2}-\d{2}$/.test(end) || end < start) {
    throw new Error('The end date must be on or after the start date.')
  }
  if (!currency || (timezone !== 'UTC' && !timezone.includes('/'))) throw new Error('Choose a currency and timezone.')
  try { new Intl.DateTimeFormat('en', { timeZone: timezone }) } catch { throw new Error('Enter a valid IANA timezone.') }
  return { name, start_date: start, end_date: end, currency, timezone, budget_minor: parseBudget(value(form, 'budget'), currency) }
}

export function creationDetails(form: FormData) {
  const origin = value(form, 'origin')
  const destination = value(form, 'destination')
  const mode = value(form, 'mode')
  if ([origin, destination].some(place => !place || place.length > 180 || /\p{Cc}/u.test(place)) || !Object.hasOwn(modes, mode)) {
    throw new Error('Enter an origin, destination, and travel mode.')
  }
  const originCoordinates = value(form, 'origin_coordinates')
  const destinationCoordinates = value(form, 'destination_coordinates')
  return { ...tripDetails(form), origin, destination, mode,
    ...(originCoordinates && { origin_coordinates: JSON.parse(originCoordinates) as { latitude: number; longitude: number } }),
    ...(destinationCoordinates && { destination_coordinates: JSON.parse(destinationCoordinates) as { latitude: number; longitude: number } }),
  }
}

const zonedParts = (time: Date, zone: string) => {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23',
  }).formatToParts(time)
  const read = (type: Intl.DateTimeFormatPartTypes) => parts.find(part => part.type === type)?.value ?? '00'
  return `${read('year')}-${read('month')}-${read('day')}T${read('hour')}:${read('minute')}:${read('second')}`
}

export function tripLocalInput(value: string, zone: string) {
  return zonedParts(new Date(value), zone)
}

export function formatTripDateTime(value: string, zone: string) {
  return new Intl.DateTimeFormat('en-IN', {
    timeZone: zone, dateStyle: 'medium', timeStyle: 'short',
  }).format(new Date(value))
}

export function tripLocalToUtc(value: string, zone: string) {
  const local = value.length === 16 ? value + ':00' : value
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}$/.test(local)) throw new Error('Enter a valid participation date and time.')
  const exact = Date.parse(local + 'Z')
  if (!Number.isFinite(exact)) throw new Error('Enter a valid participation date and time.')
  const offsets = [-86400000, 0, 86400000].map(delta => {
    const time = exact + delta
    return Date.parse(zonedParts(new Date(time), zone) + 'Z') - time
  })
  const candidates = offsets.map(offset => exact - offset).filter(time => zonedParts(new Date(time), zone) === local)
  if (!candidates.length) throw new Error('That time does not exist in this timezone. Choose a different time.')
  return new Date(Math.min(...candidates)).toISOString()
}

export function participationLabel(member: Pick<Membership, 'status' | 'effective_from' | 'effective_until'>, now = Date.now()) {
  if (member.status !== 'active' || (member.effective_until && Date.parse(member.effective_until) <= now)) return 'Departed'
  if (Date.parse(member.effective_from) > now) return 'Starts later'
  return member.effective_until ? 'Departure scheduled' : 'Active'
}

export function travelStatus(trip: Pick<Trip, 'timezone' | 'start_date' | 'end_date'>, now = new Date()) {
  const today = zonedParts(now, trip.timezone).slice(0, 10)
  if (today < trip.start_date) return 'Upcoming'
  return today <= trip.end_date ? 'In progress' : 'Travel ended'
}

export function joinCredential(value: string) {
  const trimmed = value.trim()
  const match = /^(?:https?:\/\/[^/]+)?\/join\/([a-f\d]{64})(?:[?#].*)?$/i.exec(trimmed)
  const candidate = (match?.[1] ?? trimmed).toLowerCase().replaceAll('-', '')
  if (!/^(?:[a-f\d]{16}|[a-f\d]{64})$/.test(candidate)) throw new Error('Enter a valid invitation link or join code.')
  return candidate
}
