import { QueryClient, QueryClientProvider, useQuery } from '@tanstack/react-query'
import { act, render, screen, waitFor } from '@testing-library/react'
import { beforeEach, expect, it, vi } from 'vitest'
import { useLiveTrip } from './live-trip'

type Status = 'SUBSCRIBED' | 'CHANNEL_ERROR' | 'CLOSED'
type Message = { payload: { action: string; actor: string } }
type TestTopic = { topic: string; config: unknown; status: (s: Status) => void; receive: (m: Message) => void }
const { openChannel, closeChannel } = vi.hoisted(() => ({
  openChannel: vi.fn(),
  closeChannel: vi.fn().mockResolvedValue('ok'),
}))
vi.mock('./data', () => ({
  tripClient: () => ({
    realtime: { setAuth: async () => {} },
    channel: openChannel,
    removeChannel: closeChannel,
  }),
  TripUnavailableError: Error,
}))
beforeEach(() => vi.clearAllMocks())

function surface(trip: string, viewer: string) {
  const read = {
    workspace: vi.fn(async () => ({ ready: true })),
    ledger: vi.fn(async () => ({ amount: 0 })),
    report: vi.fn(async () => ({ final: false })),
    attendance: vi.fn(async () => []),
  }
  const client = new QueryClient({ defaultOptions: { queries: { staleTime: Infinity } } })
  function Surface() {
    const live = useLiveTrip(trip, viewer)
    useQuery({ queryKey: ['trip', trip, 'workspace'], queryFn: read.workspace })
    useQuery({ queryKey: ['trip', trip, 'ledger'], queryFn: read.ledger })
    useQuery({ queryKey: ['trip', trip, 'report'], queryFn: read.report })
    useQuery({ queryKey: ['trip', trip, 'attendance'], queryFn: read.attendance })
    return <output>{viewer} {live.state} {live.notice}</output>
  }
  const rendered = render(<QueryClientProvider client={client}><Surface /></QueryClientProvider>)
  return { ...rendered, read }
}

function transport() {
  const topics: TestTopic[] = []
  openChannel.mockImplementation((topic: string, config: unknown) => {
    const entry: TestTopic = { topic, config, status: () => {}, receive: () => {} }
    topics.push(entry)
    const channel = {
      on: (_kind: string, _event: unknown, receive: typeof entry.receive) => { entry.receive = receive; return channel },
      subscribe: (status: typeof entry.status) => { entry.status = status; return channel },
    }
    return channel
  })
  return topics
}

it('coalesces same-trip changes for two clients and refetches only affected resources', async () => {
  const topics = transport()
  const admin = surface('one', 'admin')
  const member = surface('one', 'member')
  const other = surface('two', 'other')
  await waitFor(() => expect(topics).toHaveLength(3))
  expect(topics.map(t => [t.topic,t.config])).toEqual([
    ['trip:one',{config:{private:true}}], ['trip:one',{config:{private:true}}], ['trip:two',{config:{private:true}}],
  ])
  act(() => topics.forEach(t => t.status('SUBSCRIBED')))
  await screen.findByText('admin connected')
  await screen.findByText('member connected')
  await screen.findByText('other connected')
  const baseline = admin.read.ledger.mock.calls.length
  const adminWorkspace = admin.read.workspace.mock.calls.length
  const memberLedger = member.read.ledger.mock.calls.length
  const otherLedger = other.read.ledger.mock.calls.length
  act(() => topics.filter(t => t.topic === 'trip:one').forEach(t => {
    t.receive({payload:{action:'expense_created',actor:'member'}})
    t.receive({payload:{action:'expense_created',actor:'member'}})
  }))
  await screen.findByText('admin connected A new expense was added')
  await waitFor(() => expect(member.read.ledger).toHaveBeenCalledTimes(memberLedger+1))
  expect(admin.read.ledger).toHaveBeenCalledTimes(baseline+1)
  expect(admin.read.workspace).toHaveBeenCalledTimes(adminWorkspace)
  expect(other.read.ledger).toHaveBeenCalledTimes(otherLedger)
  expect(screen.getByText('member connected')).toBeTruthy()
  const adminAttendance = admin.read.attendance.mock.calls.length
  const unrelatedAttendance = other.read.attendance.mock.calls.length
  act(() => topics[0]!.receive({payload:{action:'stop_attendance_changed',actor:'member'}}))
  await screen.findByText('admin connected Stop attendance updated')
  expect(admin.read.attendance).toHaveBeenCalledTimes(adminAttendance+1)
  expect(admin.read.ledger).toHaveBeenCalledTimes(baseline+1)
  expect(other.read.attendance).toHaveBeenCalledTimes(unrelatedAttendance)
  act(() => topics[0]!.receive({payload:{action:'route_saved',actor:'member'}}))
  await screen.findByText('admin connected Itinerary updated')
  expect(admin.read.workspace).toHaveBeenCalledTimes(adminWorkspace+1)
})

it('catches up after reconnection and leaves the channel on navigation', async () => {
  const topics = transport()
  const page = surface('one', 'member')
  await waitFor(() => expect(topics).toHaveLength(1))
  const channel = topics[0]!
  act(() => channel.status('SUBSCRIBED'))
  await screen.findByText('member connected')
  const prior = page.read.report.mock.calls.length
  act(() => channel.status('CHANNEL_ERROR'))
  expect(screen.getByText('member reconnecting')).toBeTruthy()
  act(() => channel.status('SUBSCRIBED'))
  await screen.findByText('member connected')
  expect(page.read.report).toHaveBeenCalledTimes(prior+1)
  act(() => channel.status('CLOSED'))
  expect(screen.getByText('member refresh')).toBeTruthy()
  page.unmount()
  expect(closeChannel).toHaveBeenCalledTimes(1)
  act(() => channel.receive({payload:{action:'trip_closed',actor:'admin'}}))
  expect(page.read.report).toHaveBeenCalledTimes(prior+1)
})
