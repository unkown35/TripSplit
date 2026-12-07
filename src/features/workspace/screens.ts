import {
  ChartNoAxesCombined,
  LayoutGrid,
  MapPinned,
  ReceiptText,
  Settings,
  UsersRound,
  Wallet,
} from 'lucide-react'
import type { LucideIcon } from 'lucide-react'

export type PlannedScreen = {
  path: string
  title: string
  summary: string
  phase: string
  icon: LucideIcon
}

export const tripOverview: PlannedScreen = {
  path: '',
  title: 'Trip overview',
  summary: 'See your trip details, activity, and personal balance at a glance.',
  phase: '03',
  icon: LayoutGrid,
}

export const tripScreens: PlannedScreen[] = [
  { path: 'itinerary', title: 'Itinerary', summary: 'Arrange stops and choose how to travel between them.', phase: '04', icon: MapPinned },
  { path: 'expenses', title: 'Expenses', summary: 'Record payments and split costs among selected travellers.', phase: '05', icon: ReceiptText },
  { path: 'members', title: 'Members', summary: 'View roles and manage who takes part and when.', phase: '03', icon: UsersRound },
  { path: 'analytics', title: 'Analytics', summary: 'Understand spending by day, category, and traveller.', phase: '06', icon: ChartNoAxesCombined },
  { path: 'settlement', title: 'Settlement', summary: 'See who should pay whom and how much.', phase: '06', icon: Wallet },
  { path: 'settings', title: 'Trip settings', summary: 'Manage trip details, invitations, and trip status.', phase: '03', icon: Settings },
]
