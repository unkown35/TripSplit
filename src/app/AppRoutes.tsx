import { lazy, Suspense } from 'react'
import { Navigate, Route, Routes } from 'react-router'
import { SiteLayout } from '../components/layout/SiteLayout'
import { AccountPage } from '../features/auth/AccountPage'
import { AuthPage } from '../features/auth/AuthPage'
import { RequireAuth } from '../features/auth/RequireAuth'
import type { AuthBackend } from '../features/auth/auth-context'
import { LandingPage } from '../features/landing/LandingPage'
import { PlannedPage } from '../features/workspace/PlannedPage'
import { tripOverview, tripScreens } from '../features/workspace/screens'
import { NotFoundPage } from './NotFoundPage'

const AuthLayout = lazy(() => import('../features/auth/AuthLayout'))
const MyTrips = lazy(async () => ({ default: (await import('../features/trips/TripPages')).MyTripsPage }))
const CreateTrip = lazy(async () => ({ default: (await import('../features/trips/TripPages')).CreateTripPage }))
const JoinTrip = lazy(async () => ({ default: (await import('../features/trips/TripPages')).JoinTripPage }))
const TripWorkspace = lazy(async () => ({ default: (await import('../features/trips/TripWorkspace')).TripWorkspace }))
const TripOverview = lazy(async () => ({ default: (await import('../features/trips/TripWorkspace')).TripOverviewPage }))
const TripItinerary = lazy(() => import('../features/itinerary/ItineraryPage'))
const TripExpenses = lazy(() => import('../features/expenses/ExpensesPage'))
const TripMembers = lazy(async () => ({ default: (await import('../features/trips/TripWorkspace')).TripMembersPage }))
const TripSettings = lazy(async () => ({ default: (await import('../features/trips/TripWorkspace')).TripSettingsPage }))
const TripAnalytics = lazy(() => import('../features/finances/AnalyticsPage'))
const TripSettlement = lazy(() => import('../features/finances/SettlementPage'))

const tripBoundaries = [
  <Route key="overview" index element={<PlannedPage screen={tripOverview} />} />,
  ...tripScreens.map((screen) => (
    <Route key={screen.path} path={screen.path} element={<PlannedPage screen={screen} />} />
  )),
]

export function AppRoutes({ authBackend }: { authBackend?: AuthBackend | null } = {}) {
  return (
    <Routes>
      <Route element={<SiteLayout />}>
        <Route index element={<LandingPage />} />
        <Route path="workspace" element={<Navigate replace to="/trips" />} />
        <Route path="workspace/trips" element={<Navigate replace to="/trips" />} />
        <Route path="workspace/trips/new" element={<Navigate replace to="/trips/new" />} />
        <Route path="workspace/join" element={<Navigate replace to="/join" />} />
        <Route path="trips/preview">{tripBoundaries}</Route>
        <Route element={
          <Suspense fallback={<div className="container-page auth-shell"><p role="status">Checking your session…</p></div>}>
            <AuthLayout backend={authBackend} />
          </Suspense>
        }>
          <Route path="auth" element={<AuthPage />} />
          <Route element={<RequireAuth />}>
            <Route path="account" element={<AccountPage />} />
            <Route path="trips" element={<MyTrips />} />
            <Route path="trips/new" element={<CreateTrip />} />
            <Route path="join" element={<JoinTrip />} />
            <Route path="join/:inviteToken" element={<JoinTrip />} />
            <Route path="trips/:tripId" element={<TripWorkspace />}>
              <Route index element={<TripOverview />} />
              <Route path="itinerary" element={<TripItinerary />} />
              <Route path="members" element={<TripMembers />} />
              <Route path="settings" element={<TripSettings />} />
              <Route path="expenses" element={<TripExpenses />} />
              <Route path="analytics" element={<TripAnalytics />} />
              <Route path="settlement" element={<TripSettlement />} />
            </Route>
          </Route>
        </Route>
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  )
}
