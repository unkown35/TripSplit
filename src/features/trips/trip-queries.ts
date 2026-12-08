import { useQuery, useQueryClient } from '@tanstack/react-query'
import type { QueryClient, QueryKey } from '@tanstack/react-query'
import { TripUnavailableError } from './data'

export type TripResource = 'workspace' | 'ledger' | 'report' | 'invites' | 'activity' | 'attendance'

export function useTripQuery<T>(trip: string, resource: TripResource, read: () => Promise<T>, filter?: unknown, enabled = true) {
  const query = useQuery({ queryKey: ['trip', trip, resource, filter], queryFn: read, enabled })
  const response = query.error && (query.data === undefined || query.error instanceof TripUnavailableError)
    ? { status: 'error' as const, message: query.error.message }
    : query.data === undefined ? undefined : { status: 'ready' as const, data: query.data }
  return { response, staleError: query.isRefetchError, refresh: () => { void query.refetch() } }
}

export async function refreshTripQueries(client: QueryClient, trip: string, resources?: ReadonlySet<TripResource>) {
  const matches = { queryKey: ['trip', trip], predicate: ({ queryKey }: { queryKey: QueryKey }) =>
    !resources || resources.has(queryKey[2] as TripResource) }
  await client.cancelQueries(matches)
  await client.invalidateQueries(matches, { throwOnError: true })
}

export function useTripRefresh(trip: string) {
  const client = useQueryClient()
  return () => { void refreshTripQueries(client, trip).catch(() => undefined) }
}
