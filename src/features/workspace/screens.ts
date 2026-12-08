import {
  ChartNoAxesCombined,
  MapPinned,
  ReceiptText,
  Settings,
  UsersRound,
  Wallet,
} from 'lucide-react'
import type { LucideIcon } from 'lucide-react'

type TripScreen = {
  path: string
  title: string
  icon: LucideIcon
}

export const tripScreens: TripScreen[] = [
  { path: 'itinerary', title: 'Itinerary', icon: MapPinned },
  { path: 'expenses', title: 'Expenses', icon: ReceiptText },
  { path: 'members', title: 'Members', icon: UsersRound },
  { path: 'analytics', title: 'Analytics', icon: ChartNoAxesCombined },
  { path: 'settlement', title: 'Settlement', icon: Wallet },
  { path: 'settings', title: 'Trip settings', icon: Settings },
]
