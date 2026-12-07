import { useEffect, useRef, useState } from 'react'
import { captchaPolicy } from './captcha-config'

const loadingError = 'The security check could not load. Check your connection and reload the page.'

export function useCaptcha() {
  const policy = captchaPolicy(import.meta.env.VITE_TURNSTILE_SITE_KEY, window.location.hostname, import.meta.env.MODE === 'hosting')
  const token = useRef('')
  const revision = useRef(0)
  const [attempt, setAttempt] = useState(0)
  const [ready, setReady] = useState(false)
  const [loaded, setLoaded] = useState(false)
  const [error, setError] = useState('')
  const [reload, setReload] = useState(false)

  useEffect(() => {
    if (policy.mode !== 'widget' || loaded || error) return
    const timer = window.setTimeout(() => {
      setError(loadingError)
      setReload(true)
    }, 15_000)
    return () => window.clearTimeout(timer)
  }, [attempt, error, loaded, policy.mode])

  function fail(message: string, pageReload = false) {
    if (attempt !== revision.current) return
    token.current = ''
    setReady(false)
    setError(message)
    setReload(pageReload)
  }

  return {
    policy, attempt, ready, loaded, error, reload,
    markLoaded() { if (attempt === revision.current) setLoaded(true) },
    accept(value: string) {
      if (attempt !== revision.current || !value || value.length > 2048) return
      token.current = value
      setLoaded(true)
      setError('')
      setReload(false)
      setReady(true)
    },
    fail,
    scriptFailed() { fail(loadingError, true) },
    take() {
      if (policy.mode === 'local') return undefined
      if (policy.mode !== 'widget' || !token.current) return null
      const value = token.current
      token.current = ''
      setReady(false)
      return value
    },
    reset() {
      if (policy.mode !== 'widget') return
      token.current = ''
      setReady(false)
      setError('')
      setReload(false)
      setLoaded(false)
      setAttempt(++revision.current)
    },
  }
}
