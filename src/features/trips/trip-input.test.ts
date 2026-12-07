import { expect, it } from 'vitest'
import { joinCredential, parseBudget, participationLabel, travelStatus, tripLocalToUtc } from './trip-input'

it('parses exact minor units and enforces the selected currency precision', () => {
  expect(parseBudget('12600.10', 'INR')).toBe('1260010')
  expect(parseBudget('12.004', 'KWD')).toBe('12004')
  expect(parseBudget('12', 'JPY')).toBe('12')
  expect(parseBudget('', 'INR')).toBeNull()
  expect(() => parseBudget('12.01', 'JPY')).toThrow()
  expect(() => parseBudget('90071992547409.92', 'INR')).toThrow(/supported limit/)
})

it('converts trip-local time and rejects skipped daylight-saving times', () => {
  expect(tripLocalToUtc('2026-12-08T12:00', 'Asia/Kolkata')).toBe('2026-12-08T06:30:00.000Z')
  expect(() => tripLocalToUtc('2026-03-08T02:30', 'America/New_York')).toThrow(/does not exist/)
  expect(tripLocalToUtc('2026-11-01T01:30', 'America/New_York')).toBe('2026-11-01T05:30:00.000Z')
})

it('treats the exact departure time as departed and preserves an earlier scheduled status', () => {
  const end = '2026-12-08T12:00:00Z'
  const member = { status: 'active', effective_from: '2026-12-01T00:00:00Z', effective_until: end } as const
  expect(participationLabel(member, Date.parse(end) - 1)).toBe('Departure scheduled')
  expect(participationLabel(member, Date.parse(end))).toBe('Departed')
  expect(participationLabel(member, Date.parse(member.effective_from))).toBe('Departure scheduled')
})

it('evaluates travel dates in the trip timezone without altering financial status', () => {
  const trip = { start_date: '2026-12-08', end_date: '2026-12-08', timezone: 'Asia/Kolkata', status: 'open' }
  expect(travelStatus(trip, new Date('2026-12-07T19:00:00Z'))).toBe('In progress')
  expect(travelStatus(trip, new Date('2026-12-08T20:00:00Z'))).toBe('Travel ended')
  expect(trip.status).toBe('open')
})

it('normalizes join codes and extracts the invitation credential without navigating to an external URL', () => {
  const token = 'ae'.repeat(32)
  expect(joinCredential('0123-ABCD-4567-EF89')).toBe('0123abcd4567ef89')
  expect(joinCredential('https://another.example/join/' + token)).toBe(token)
  expect(() => joinCredential('//another.example/other')).toThrow()
})
