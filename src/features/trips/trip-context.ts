import { useOutletContext } from 'react-router'
import type { TripView } from './data'

export type TripContext = TripView & {
  viewerId: string | undefined
  canManage: boolean
  canEditRoute: boolean
  routeSaved: boolean
  refresh: () => void
  onRouteSaved: (version: number) => void
  now: number
}

export const useTrip = () => useOutletContext<TripContext>()
