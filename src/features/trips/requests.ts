import { useEffect, useRef, useState } from 'react'

type Outcome<T> = { status: 'ready'; data: T } | { status: 'error'; message: string }
const message = (error: unknown) => error instanceof Error ? error.message : 'Something went wrong. Try again.'

export function useTripClock() {
  const [now, setNow] = useState(Date.now)
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 15000)
    return () => window.clearInterval(timer)
  }, [])
  return now
}

export function useTripRead<T>(read: () => Promise<T>) {
  const [revision, setRevision] = useState(0)
  const [response, setResponse] = useState<{ read: typeof read; revision: number; outcome: Outcome<T> }>()
  useEffect(() => {
    let cancelled = false
    void Promise.resolve().then(read).then(
      data => { if (!cancelled) setResponse({ read, revision, outcome: { status: 'ready', data } }) },
      error => { if (!cancelled) setResponse({ read, revision, outcome: { status: 'error', message: message(error) } }) },
    )
    return () => { cancelled = true }
  }, [read, revision])
  return {
    response: response?.read === read && response.revision === revision ? response.outcome : undefined,
    refresh: () => setRevision(current => current + 1),
  }
}

export function useTripAction() {
  const running = useRef(false)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  async function run(action: () => Promise<void>) {
    if (running.current) return
    running.current = true
    setPending(true)
    setError('')
    try {
      await action()
    } catch (reason) {
      setError(message(reason))
    } finally {
      running.current = false
      setPending(false)
    }
  }
  return { pending, error, run, clearError: () => setError('') }
}

export function useMutationId() {
  const last = useRef<{ fingerprint: string; id: string }>(undefined)
  return {
    forInput(input: unknown) {
      const fingerprint = JSON.stringify(input)
      if (last.current?.fingerprint === fingerprint) return last.current.id
      const id = crypto.randomUUID()
      last.current = { fingerprint, id }
      return id
    },
    clear() { last.current = undefined },
  }
}
