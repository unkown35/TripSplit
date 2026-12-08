import type { Membership, Trip } from './data'
import { participationLabel, tripLocalInput } from './trip-input'

export function participationTimeline(
  trip: Pick<Trip, 'start_date' | 'end_date' | 'timezone'>,
  members: Pick<Membership, 'id' | 'effective_from' | 'effective_until' | 'status'>[],
  now: number,
) {
  const day = (value: string) => Date.parse(value + 'T00:00:00Z') / 86400000
  const local = (iso: string) => tripLocalInput(iso, trip.timezone).slice(0, 10)
  const today = local(new Date(now).toISOString())
  const rows = members.map(member => {
    const start = local(member.effective_from)
    const end = member.effective_until ? local(member.effective_until) : null
    const status = participationLabel(member, now)
    return {
      id: member.id, start, end, status,
      startDay: start >= trip.start_date && start <= trip.end_date ? day(start) - day(trip.start_date) + 1 : null,
      barEnd: end ?? (status === 'Departed' ? start : [start, trip.end_date, today].sort().at(-1)!),
      late: start > trip.start_date, early: end !== null && end <= trip.end_date,
    }
  })
  const starts = [trip.start_date, ...rows.map(row => row.start)].sort()
  const ends = [trip.end_date, ...rows.map(row => row.barEnd)].sort()
  const first = starts[0]!
  const last = ends.at(-1)!
  const width = day(last) - day(first) + 1
  const left = (date: string) => (day(date) - day(first)) / width * 100
  return { first, last, travelOffset: left(trip.start_date), travelWidth: (day(trip.end_date) - day(trip.start_date) + 1) / width * 100,
    rows: rows.map(row => ({ ...row, offset: left(row.start), width: (day(row.barEnd) - day(row.start) + 1) / width * 100 })),
  }
}
