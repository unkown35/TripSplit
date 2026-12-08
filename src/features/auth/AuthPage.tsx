import { ArrowRight, Eye, EyeOff, KeyRound } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import type { SubmitEvent } from 'react'
import { Navigate, useLocation, useSearchParams } from 'react-router'
import { useAuth } from './auth-context'
import type { AuthBackend } from './auth-context'
import { authErrorMessage, readAuthForm, readEmailReturn, rememberEmailReturn, safeReturnPath } from './auth-input'
import type { AuthField, AuthMode } from './auth-input'
import { CaptchaField } from './CaptchaField'
import { useCaptcha } from './use-captcha'

function AuthForm({ auth, mode, returnPath, switchMode, startGuest }: {
  auth: AuthBackend['auth']; mode: AuthMode; returnPath: string; switchMode: () => void; startGuest: () => void
}) {
  const registering = mode === 'register'
  const inFlight = useRef(false)
  const [pending, setPending] = useState(false)
  const [showPassword, setShowPassword] = useState(false)
  const [errors, setErrors] = useState<Partial<Record<AuthField, string>>>({})
  const [error, setError] = useState('')
  const [confirmation, setConfirmation] = useState(false)
  const captcha = useCaptcha()

  async function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    if (inFlight.current) return
    const form = event.currentTarget
    const { displayName, email, password, errors } = readAuthForm(form, mode)
    setErrors(errors)
    setError('')
    setConfirmation(false)
    if (Object.keys(errors).length) return
    const captchaToken = captcha.take()
    if (captchaToken === null) {
      setError('Complete the security check before continuing.')
      return
    }

    inFlight.current = true
    setPending(true)
    try {
      const credentials = { email, password }
      const captchaOptions = captchaToken ? { captchaToken } : {}
      const result = registering
        ? await auth.signUp({
          ...credentials,
          options: { ...captchaOptions, data: { display_name: displayName }, emailRedirectTo: new URL('/auth', window.location.origin).href },
        })
        : await auth.signInWithPassword(captchaToken ? { ...credentials, options: captchaOptions } : credentials)
      if (result.error) setError(authErrorMessage(result.error))
      else if (registering && !result.data.session) {
        rememberEmailReturn(returnPath)
        form.reset()
        setShowPassword(false)
        setConfirmation(true)
      }
    } catch {
      setError(authErrorMessage({}))
    } finally {
      inFlight.current = false
      setPending(false)
      captcha.reset()
    }
  }

  return (
    <form className="auth-form" onSubmit={(event) => void submit(event)} noValidate aria-busy={pending}>
      {auth.signInAnonymously && <div className="auth-guest-entry">
        <button className="action-link action-link--primary auth-submit" type="button" disabled={pending} onClick={startGuest}>
          Continue as guest <ArrowRight size={18} aria-hidden="true" />
        </button>
        <p className="auth-hint">Create or join a trip without email confirmation.</p>
      </div>}
      {registering && <p className="auth-hint">Email confirmation is required. Public confirmation email delivery is pending. Guests can use TripSplit without email.</p>}
      {registering && (
        <div className="auth-field">
          <label htmlFor="auth-name">Display name</label>
          <input id="auth-name" name="displayName" autoComplete="nickname" maxLength={80} required
            aria-invalid={!!errors.displayName} aria-describedby={errors.displayName ? 'auth-name-error' : undefined} />
          {errors.displayName && <p id="auth-name-error" className="auth-field-error">{errors.displayName}</p>}
        </div>
      )}
      <div className="auth-field">
        <label htmlFor="auth-email">Email address</label>
        <input id="auth-email" name="email" type="email" autoComplete="username" maxLength={254} required
          aria-invalid={!!errors.email} aria-describedby={errors.email ? 'auth-email-error' : undefined} />
        {errors.email && <p id="auth-email-error" className="auth-field-error">{errors.email}</p>}
      </div>
      <div className="auth-field">
        <label htmlFor="auth-password">Password</label>
        <div className="auth-password">
          <input id="auth-password" name="password" type={showPassword ? 'text' : 'password'} required
            autoComplete={registering ? 'new-password' : 'current-password'} aria-invalid={!!errors.password}
            aria-describedby={errors.password ? 'auth-password-error' : registering ? 'auth-password-hint' : undefined} />
          <button type="button" className="auth-password-toggle" onClick={() => setShowPassword(!showPassword)}
            aria-label={showPassword ? 'Hide password' : 'Show password'} aria-controls="auth-password">
            {showPassword ? <EyeOff size={20} aria-hidden="true" /> : <Eye size={20} aria-hidden="true" />}
          </button>
        </div>
        {errors.password
          ? <p id="auth-password-error" className="auth-field-error">{errors.password}</p>
          : registering && <p className="auth-hint" id="auth-password-hint">Use at least 8 characters.</p>}
      </div>
      {Object.keys(errors).length > 0 && <p className="sr-only" role="alert">Check the highlighted fields.</p>}
      {error && <p className="auth-notice auth-notice--error" role="alert">{error}</p>}
      {confirmation && (
        <p className="auth-notice" role="status">Check your inbox for a confirmation link. Open it in this tab to continue, or sign in after confirming.</p>
      )}
      <CaptchaField captcha={captcha} pending={pending} purpose={mode} />
      <button className="action-link action-link--secondary auth-submit" type="submit" disabled={pending || (captcha.policy.mode !== 'local' && !captcha.ready)}>
        {pending ? (registering ? 'Creating account…' : 'Signing in…') : (registering ? 'Create account' : 'Sign in')}
        <ArrowRight size={18} aria-hidden="true" />
      </button>
      <p className="auth-switch">
        {registering ? 'Already have an account?' : 'New to TripSplit?'}{' '}
        <button type="button" disabled={pending} onClick={switchMode}>
          {registering ? 'Back to sign in' : 'Create an account'}
        </button>
      </p>
    </form>
  )
}

function GuestForm({ auth, back }: { auth: AuthBackend['auth']; back: () => void }) {
  const running = useRef(false)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  const captcha = useCaptcha()
  async function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    if (running.current || !auth.signInAnonymously) return
    const name = String(new FormData(event.currentTarget).get('displayName') ?? '').trim()
    if (!name || name.length > 80 || /\p{Cc}/u.test(name)) {
      setError('Enter a display name of up to 80 characters.')
      return
    }
    const captchaToken = captcha.take()
    if (captchaToken === null) {
      setError('Complete the security check before continuing.')
      return
    }
    running.current = true
    setPending(true)
    setError('')
    try {
      const response = await auth.signInAnonymously({
        options: { data: { display_name: name }, ...(captchaToken && { captchaToken }) },
      })
      if (response.error) setError(response.error.code === 'anonymous_provider_disabled'
        ? 'Guest sign-in is currently unavailable.' : authErrorMessage(response.error))
    } catch {
      setError(authErrorMessage({}))
    } finally {
      running.current = false
      setPending(false)
      captcha.reset()
    }
  }
  return (
    <form className="auth-form" onSubmit={event => void submit(event)} aria-busy={pending}>
      <div className="auth-field">
        <label htmlFor="guest-name">Display name</label>
        <input id="guest-name" name="displayName" autoComplete="nickname" maxLength={80} required />
      </div>
      <p className="auth-notice">Your guest account stays in this browser. Signing out, clearing browser storage, or changing devices may prevent you from getting back into it.</p>
      {error && <p className="auth-notice auth-notice--error" role="alert">{error}</p>}
      <CaptchaField captcha={captcha} pending={pending} purpose="guest" />
      <button className="action-link action-link--primary auth-submit" type="submit" disabled={pending || (captcha.policy.mode !== 'local' && !captcha.ready)}>
        {pending ? 'Starting guest session…' : 'Start guest session'} <ArrowRight size={18} aria-hidden="true" />
      </button>
      <button className="action-link action-link--secondary" type="button" disabled={pending} onClick={back}>Back to sign in</button>
    </form>
  )
}

export function AuthPage() {
  const { access, backend, retrySession } = useAuth()
  const [mode, setMode] = useState<AuthMode>('login')
  const [query] = useSearchParams()
  const [guestChoice, setGuest] = useState<boolean>()
  const { hash } = useLocation()
  const [savedReturn] = useState(readEmailReturn)
  const returnPath = safeReturnPath(query.get('returnTo') ?? savedReturn)
  const guest = guestChoice ?? (returnPath === '/trips/demo' && !!backend?.auth.signInAnonymously)
  const session = access.status === 'ready' && access.session
  const confirmationReturn = query.has('code') || query.has('error') || new URLSearchParams(hash.slice(1)).has('error')

  useEffect(() => {
    if (session) rememberEmailReturn(null)
  }, [session])

  if (session) return <Navigate replace to={guest && returnPath === '/account' && !query.has('returnTo') ? '/trips' : returnPath} />

  return (
    <div className="container-page auth-shell">
      <section className="auth-panel" aria-labelledby="auth-heading">
        <span className="icon-tile" aria-hidden="true"><KeyRound size={21} /></span>
        <h1 id="auth-heading">{guest ? 'Continue as guest' : mode === 'register' ? 'Create your account' : 'Sign in to TripSplit'}</h1>
        <p className="auth-description">{returnPath === '/trips/demo'
          ? 'Sign in to keep your private Rajasthan demo. Guests can continue in this browser without email.'
          : guest ? 'Choose the name other travellers will see.' : 'Use your email to access your TripSplit account.'}</p>
        {access.status === 'loading' && <p className="auth-notice" role="status">Checking your session…</p>}
        {access.status === 'unavailable' && (
          <div className="auth-status">
            <p className="auth-notice auth-notice--error" role="alert">
              {access.reason === 'configuration'
                ? 'Sign-in is unavailable because the authentication service is not configured. Contact the site owner.'
                : 'We couldn’t restore your session. Check your connection and try again.'}
            </p>
            {access.reason === 'session' &&
              <button className="action-link action-link--secondary" type="button" onClick={retrySession}>Try again</button>}
          </div>
        )}
        {access.status === 'ready' && backend && (
          <>
            {confirmationReturn && (
              <p className="auth-notice" role="status">If you confirmed your email, you can sign in below.</p>
            )}
            {guest ? <GuestForm auth={backend.auth} back={() => setGuest(false)} />
              : <AuthForm key={mode} auth={backend.auth} mode={mode} returnPath={returnPath} startGuest={() => setGuest(true)}
                switchMode={() => setMode(mode === 'login' ? 'register' : 'login')} />}
          </>
        )}
      </section>
    </div>
  )
}
