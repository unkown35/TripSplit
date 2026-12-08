import { useCallback } from 'react'
import type { Database } from '../../lib/supabase/database.types'
import { result, tripClient } from './data'
import { useTripQuery } from './trip-queries'

export const attendanceLabels = {
  attending: 'Attending', skipping: 'Skipping', undecided: 'Undecided',
}
export type Preference = keyof typeof attendanceLabels
export type Attendance = Database['public']['Tables']['stop_attendance']['Row'] & {
  preference: Preference
  stop: { place_name: string; archived_at: string | null }
}

export function useAttendance(trip: string, enabled: boolean) {
  const read = useCallback(async () => {
    const rows: Attendance[] = []
    const pageSize = 200
    for (let offset = 0; ; offset += pageSize) {
      const page = await tripClient().from('stop_attendance')
        .select('*,stop:route_stops!inner(place_name,archived_at)').eq('trip_id', trip)
        .order('stop_id').order('member_id').range(offset, offset + pageSize - 1)
      if (page.error?.code === 'PGRST205' || page.error?.code === '42P01') return null
      const items = result(page) as Attendance[]
      rows.push(...items)
      if (items.length < pageSize) return rows
    }
  }, [trip])
  return useTripQuery(trip, 'attendance', read, undefined, enabled)
}
