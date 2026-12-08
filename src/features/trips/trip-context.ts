import { useOutletContext } from 'react-router'
import type { TripView } from './data'
import type { useAttendance } from './attendance'

export type TripContext = TripView & {
  viewerId: string | undefined
  canManage: boolean
  canEditRoute: boolean
  routeSaved: boolean
  refresh: () => void
  onRouteSaved: (version: number) => void
  now: number
  attendance: ReturnType<typeof useAttendance>
}

export const useTrip = () => useOutletContext<TripContext>()
