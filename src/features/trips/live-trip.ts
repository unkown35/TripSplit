import { useQueryClient } from '@tanstack/react-query'
import { useEffect, useState } from 'react'
import { tripClient } from './data'
import { refreshTripQueries } from './trip-queries'
import type { TripResource } from './trip-queries'

export const activityLabels = {
  trip_created: 'Trip created',
  settings_changed: 'Trip settings updated',
  member_joined: 'A traveller joined the trip',
  participation_changed: 'Participation updated',
  stop_attendance_changed: 'Stop attendance updated',
  route_saved: 'Itinerary updated',
  expense_created: 'A new expense was added',
  expense_updated: 'An expense was updated',
  expense_voided: 'An expense was deleted',
  trip_closed: 'Trip finances were closed',
}

const changes: Record<Exclude<keyof typeof activityLabels, 'trip_created'>, TripResource[]> = {
  settings_changed: ['workspace', 'ledger', 'report'],
  member_joined: ['workspace', 'invites', 'ledger', 'report'],
  participation_changed: ['workspace', 'ledger', 'report'],
  stop_attendance_changed: ['attendance'],
  route_saved: ['workspace', 'ledger', 'report', 'attendance'],
  expense_created: ['ledger', 'report'],
  expense_updated: ['ledger', 'report'],
  expense_voided: ['ledger', 'report'],
  trip_closed: ['workspace', 'ledger', 'report'],
}

const leaving = new Map<string, Promise<unknown>>()
const batchMs = 180

export function useLiveTrip(trip: string, viewer: string | undefined) {
  const cache = useQueryClient()
  const [state, setState] = useState<'connecting' | 'connected' | 'reconnecting' | 'refresh'>('connecting')
  const [notice, setNotice] = useState('')
  const [connection, setConnection] = useState(0)

  useEffect(() => {
    if (!viewer) return
    const topic = 'trip:' + trip
    let active = true
    let connected = false
    let timeout: number | undefined
    let batch: number | undefined
    let running = false
    let catchUp = false
    let latest = ''
    let close: (() => Promise<unknown>) | undefined
    const pending = new Set<TripResource>()

    function schedule() {
      if (!active || running || batch !== undefined) return
      batch = window.setTimeout(() => { batch = undefined; void flush() }, batchMs)
    }
    async function flush() {
      running = true
      const resources = catchUp ? undefined : new Set(pending)
      const announcement = latest
      catchUp = false
      pending.clear()
      latest = ''
      try {
        await refreshTripQueries(cache, trip, resources)
        if (active && connected) {
          setState('connected')
          if (announcement) setNotice(announcement)
        }
      } catch {
        if (active) setState('refresh')
      } finally {
        running = false
        if (catchUp || pending.size) schedule()
      }
    }
    function disconnected() {
      connected = false
      setState('reconnecting')
      window.clearTimeout(timeout)
      timeout = window.setTimeout(() => { if (active && !connected) setState('refresh') }, 7000)
    }

    void Promise.resolve().then(async () => {
      await leaving.get(topic)
      if (!active) return
      const client = tripClient()
      await client.realtime.setAuth()
      if (!active) return
      const channel = client.channel(topic, { config: { private: true } })
      close = () => client.removeChannel(channel)
      timeout = window.setTimeout(() => { if (active && !connected) setState('refresh') }, 10000)
      channel.on('broadcast', { event: 'trip_updated' }, ({ payload }) => {
        if (!active || !payload || typeof payload.action !== 'string' || !Object.hasOwn(changes, payload.action)) return
        const action = payload.action as keyof typeof changes
        for (const resource of changes[action]) pending.add(resource)
        pending.add('activity')
        if (typeof payload.actor === 'string' && payload.actor !== viewer) latest = activityLabels[action]
        schedule()
      }).subscribe(status => {
        if (!active) return
        if (status === 'SUBSCRIBED') {
          connected = true
          window.clearTimeout(timeout)
          catchUp = true
          schedule()
        } else if (status === 'CLOSED') {
          connected = false
          setState('refresh')
        } else {
          disconnected()
        }
      })
    }).catch(() => { if (active) setState('refresh') })

    function online() { setConnection(value => value + 1) }
    window.addEventListener('offline', disconnected)
    window.addEventListener('online', online)
    return () => {
      active = false
      window.clearTimeout(timeout)
      window.clearTimeout(batch)
      window.removeEventListener('offline', disconnected)
      window.removeEventListener('online', online)
      if (close) {
        const done = close().catch(() => undefined)
        leaving.set(topic, done)
        void done.then(() => { if (leaving.get(topic) === done) leaving.delete(topic) })
      }
    }
  }, [cache, trip, viewer, connection])

  function retry() {
    setState('connecting')
    setConnection(value => value + 1)
  }

  return { state, notice, retry }
}
