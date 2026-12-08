import { AuthApiError, createClient } from '@supabase/supabase-js'
import type { AuthChangeEvent, Session } from '@supabase/supabase-js'
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter, useLocation } from 'react-router'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { AppRoutes } from '../../app/AppRoutes'
import type { AuthBackend, Profile } from './auth-context'
import type { TurnstileProps } from '@marsidev/react-turnstile'

vi.mock('@marsidev/react-turnstile', () => ({
  Turnstile: (props: TurnstileProps) => <div aria-label="Test challenge">
    <button type="button" onClick={() => props.onSuccess?.('test-response')}>Complete challenge</button>
    <button type="button" onClick={() => props.onExpire?.('test-response')}>Expire challenge</button>
    <button type="button" onClick={() => props.onError?.('test')}>Fail challenge</button>
    <button type="button" onClick={() => props.scriptOptions?.onError?.()}>Fail to load challenge</button>
  </div>,
}))

const session: Session = {
  access_token: 'mock-access-token',
  refresh_token: 'mock-refresh-token',
  token_type: 'bearer',
  expires_in: 3600,
  expires_at: Math.floor(Date.now() / 1000) + 3600,
  user: {
    id: '00000000-0000-4000-8000-000000000001',
    app_metadata: {},
    user_metadata: {},
    aud: 'authenticated',
    created_at: '2026-12-07T10:00:00Z',
    email: 'traveller@example.test',
  },
}

const profile: Profile = {
  id: session.user.id,
  display_name: 'Traveller',
  avatar_url: null,
  created_at: session.user.created_at,
  updated_at: session.user.created_at,
}

function deferred<T>() {
  let resolve!: (value: T) => void
  const promise = new Promise<T>((settle) => { resolve = settle })
  return { promise, resolve }
}

function mockAuth(initialSession: Session | null = null) {
  let listener: ((event: AuthChangeEvent, session: Session | null) => void) | undefined
  const emit = (event: AuthChangeEvent, session: Session | null) => listener?.(event, session)
  const auth = {
    onAuthStateChange: vi.fn<AuthBackend['auth']['onAuthStateChange']>((callback) => {
      listener = (event, session) => { void callback(event, session) }
      return { data: { subscription: { id: 'test', callback, unsubscribe: () => { listener = undefined } } } }
    }),
    getSession: vi.fn<AuthBackend['auth']['getSession']>(async () => initialSession
      ? { data: { session: initialSession }, error: null }
      : { data: { session: null }, error: null }),
    signInWithPassword: vi.fn<AuthBackend['auth']['signInWithPassword']>(async () => {
      emit('SIGNED_IN', session)
      return { data: { user: session.user, session }, error: null }
    }),
    signUp: vi.fn<AuthBackend['auth']['signUp']>(async () => ({ data: { user: session.user, session: null }, error: null })),
    signInAnonymously: vi.fn<NonNullable<AuthBackend['auth']['signInAnonymously']>>(async () => {
      const guest = { ...session, user: { ...session.user, is_anonymous: true } }
      emit('SIGNED_IN', guest)
      return { data: { user: guest.user, session: guest }, error: null }
    }),
    signOut: vi.fn<AuthBackend['auth']['signOut']>(async () => {
      emit('SIGNED_OUT', null)
      return { error: null }
    }),
  }
  const ensureProfile = vi.fn(async (): Promise<{ data: Profile | null; error: unknown }> => ({ data: profile, error: null }))
  return { auth, ensureProfile, emit }
}

function CurrentLocation() {
  const { pathname, search, hash } = useLocation()
  return <div data-testid="current-location" hidden>{pathname + search + hash}</div>
}

function open(path: string, backend: AuthBackend | null) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <AppRoutes authBackend={backend} />
      <CurrentLocation />
    </MemoryRouter>,
  )
}

function enterCredentials(email = 'traveller@example.test', password = 'test-password') {
  fireEvent.change(screen.getByLabelText('Email address'), { target: { value: email } })
  fireEvent.change(screen.getByLabelText('Password'), { target: { value: password } })
}

async function signInButton() {
  return screen.findByRole('button', { name: 'Sign in' })
}

afterEach(() => {
  window.sessionStorage.clear()
  vi.unstubAllEnvs()
})

describe('Turnstile Auth integration with a test widget and mocked backend', () => {
  const usingWidget = () => vi.stubEnv('VITE_TURNSTILE_SITE_KEY', '1x00000000000000000000AA')
  const complete = () => fireEvent.click(screen.getByRole('button', { name: 'Complete challenge' }))

  it('opens demo guest onboarding with Turnstile and preserves the authorized return', async () => {
    usingWidget()
    const backend = mockAuth()
    open('/trips/demo', backend)
    await screen.findByRole('heading', { name: 'Continue as guest' })
    fireEvent.change(screen.getByLabelText('Display name'), { target: { value: 'Demo guest' } })
    const start = screen.getByRole('button', { name: 'Start guest session' })
    expect(start).toHaveProperty('disabled', true)
    complete()
    fireEvent.click(start)
    expect(await screen.findByRole('heading', { name: 'Explore Rajasthan Trip' })).toBeTruthy()
    expect(screen.getByTestId('current-location').textContent).toBe('/trips/demo')
    expect(backend.auth.signInAnonymously).toHaveBeenCalledExactlyOnceWith({
      options: { data: { display_name: 'Demo guest' }, captchaToken: 'test-response' },
    })
  })

  it('requires a fresh guest token, recovers from expiry, and preserves the invitation return', async () => {
    usingWidget()
    const backend = mockAuth()
    open('/join/safe-code?source=group', backend)
    fireEvent.click(await screen.findByRole('button', { name: 'Continue as guest' }))
    const start = screen.getByRole('button', { name: 'Start guest session' })
    fireEvent.change(screen.getByLabelText('Display name'), { target: { value: 'Guest traveller' } })
    expect(start).toHaveProperty('disabled', true)
    fireEvent.submit(start.closest('form')!)
    expect(backend.auth.signInAnonymously).not.toHaveBeenCalled()
    complete()
    fireEvent.click(screen.getByRole('button', { name: 'Expire challenge' }))
    expect(start).toHaveProperty('disabled', true)
    expect(screen.getByText(/security check expired/)).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Restart security check' }))
    complete()
    fireEvent.click(start)
    await screen.findByRole('heading', { name: 'Join a trip' })
    expect(screen.getByTestId('current-location').textContent).toBe('/join/safe-code?source=group')
    expect(backend.auth.signInAnonymously).toHaveBeenCalledExactlyOnceWith({
      options: { data: { display_name: 'Guest traveller' }, captchaToken: 'test-response' },
    })
  })

  it('sends the password token once and asks for a fresh challenge after server rejection', async () => {
    usingWidget()
    const backend = mockAuth()
    const pending = deferred<Awaited<ReturnType<AuthBackend['auth']['signInWithPassword']>>>()
    backend.auth.signInWithPassword.mockReturnValueOnce(pending.promise)
    open('/auth', backend)
    const button = await signInButton()
    enterCredentials()
    complete()
    fireEvent.submit(button.closest('form')!)
    fireEvent.submit(button.closest('form')!)
    expect(backend.auth.signInWithPassword).toHaveBeenCalledExactlyOnceWith({
      email: 'traveller@example.test', password: 'test-password', options: { captchaToken: 'test-response' },
    })
    pending.resolve({ data: { user: null, session: null }, error: new AuthApiError('raw details', 400, 'captcha_failed') })
    await screen.findByText(/security check was rejected/)
    expect(button).toHaveProperty('disabled', true)
    expect(screen.queryByText('raw details')).toBeNull()
    complete()
    expect(button).toHaveProperty('disabled', false)
  })

  it('passes the registration token and the exact callback origin', async () => {
    usingWidget()
    const backend = mockAuth()
    open('/auth', backend)
    fireEvent.click(await screen.findByRole('button', { name: 'Create an account' }))
    fireEvent.change(screen.getByLabelText('Display name'), { target: { value: 'Traveller' } })
    enterCredentials()
    complete()
    fireEvent.click(screen.getByRole('button', { name: 'Create account' }))
    await screen.findByText(/Check your inbox/)
    expect(backend.auth.signUp).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({
      options: { data: { display_name: 'Traveller' }, captchaToken: 'test-response', emailRedirectTo: window.location.origin + '/auth' },
    }))
  })

  it('shows accessible retry and reload paths after widget and loader failures', async () => {
    usingWidget()
    const backend = mockAuth()
    open('/auth', backend)
    const submit = await signInButton()
    fireEvent.click(screen.getByRole('button', { name: 'Fail challenge' }))
    expect(screen.getByRole('alert').textContent).toContain('security check failed')
    fireEvent.click(screen.getByRole('button', { name: 'Restart security check' }))
    fireEvent.click(screen.getByRole('button', { name: 'Fail to load challenge' }))
    expect(screen.getByRole('alert').textContent).toContain('could not load')
    expect(screen.getByRole('button', { name: 'Reload sign-in page' })).toBeTruthy()
    expect(submit).toHaveProperty('disabled', true)
    expect(backend.auth.signInWithPassword).not.toHaveBeenCalled()
  })

  it('blocks all new sign-ins if the hosted build has no usable site key', async () => {
    vi.stubEnv('MODE', 'hosting')
    vi.stubEnv('VITE_TURNSTILE_SITE_KEY', '')
    const backend = mockAuth()
    open('/auth', backend)
    expect((await screen.findByRole('alert')).textContent).toContain('security check is unavailable')
    expect(await signInButton()).toHaveProperty('disabled', true)
    enterCredentials()
    fireEvent.submit((await signInButton()).closest('form')!)
    expect(backend.auth.signInWithPassword).not.toHaveBeenCalled()
  })
})

describe('Phase 02 authentication screens with a mocked backend', () => {
  it('explains missing configuration and keeps the landing page accessible', async () => {
    const app = open('/auth', null)
    expect((await screen.findByRole('alert')).textContent).toContain('Sign-in is unavailable')
    expect(screen.queryByLabelText('Email address')).toBeNull()
    app.unmount()
    open('/', null)
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Travel together. Settle smarter.')
  })

  it('keeps protected content hidden while authentication initializes', async () => {
    const backend = mockAuth()
    const initial = deferred<Awaited<ReturnType<AuthBackend['auth']['getSession']>>>()
    backend.auth.getSession.mockReturnValueOnce(initial.promise)
    open('/trips/real-trip/expenses', backend)

    expect(screen.getByRole('status').textContent).toContain('Checking your session')
    expect(screen.queryByRole('heading', { name: 'Expenses' })).toBeNull()

    initial.resolve({ data: { session: null }, error: null })
    await signInButton()
    expect(screen.getByTestId('current-location').textContent).toBe('/auth?returnTo=%2Ftrips%2Freal-trip%2Fexpenses')
  })

  it('keeps a newer auth event when session initialization resolves later', async () => {
    const backend = mockAuth()
    const initial = deferred<Awaited<ReturnType<AuthBackend['auth']['getSession']>>>()
    backend.auth.getSession.mockReturnValueOnce(initial.promise)
    open('/account', backend)
    await waitFor(() => expect(backend.auth.onAuthStateChange).toHaveBeenCalledTimes(1))
    act(() => backend.emit('SIGNED_IN', session))
    await screen.findByText('Traveller', { selector: 'strong' })
    await act(async () => initial.resolve({ data: { session: null }, error: null }))
    expect(screen.getByRole('heading', { name: 'Your account' })).toBeTruthy()
  })

  it('retries initialization after a connection failure', async () => {
    const backend = mockAuth()
    backend.auth.getSession.mockRejectedValueOnce(new Error('Network unavailable'))
    open('/account', backend)
    expect((await screen.findByRole('alert')).textContent).toContain('couldn’t restore your session')
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }))
    await signInButton()
    expect(backend.auth.getSession).toHaveBeenCalledTimes(2)
  })

  it('validates email and password before a login request', async () => {
    const backend = mockAuth()
    open('/auth', backend)
    fireEvent.click(await signInButton())
    expect(screen.getByText('Enter a valid email address.')).toBeTruthy()
    expect(screen.getByText('Enter your password.')).toBeTruthy()
    expect(screen.getByLabelText('Email address').getAttribute('aria-invalid')).toBe('true')
    expect(backend.auth.signInWithPassword).not.toHaveBeenCalled()
  })

  it('validates display name and password before a registration request', async () => {
    const backend = mockAuth()
    open('/auth', backend)
    fireEvent.click(await screen.findByRole('button', { name: 'Create an account' }))
    enterCredentials('traveller@example.test', 'short')
    fireEvent.click(screen.getByRole('button', { name: 'Create account' }))
    expect(screen.getByText(/Enter a display name/)).toBeTruthy()
    expect(screen.getByText(/no more than 72 UTF-8 bytes/)).toBeTruthy()
    expect(backend.auth.signUp).not.toHaveBeenCalled()
  })

  it('handles invalid credentials and unconfirmed email without exposing upstream details', async () => {
    const backend = mockAuth()
    backend.auth.signInWithPassword
      .mockResolvedValueOnce({ data: { user: null, session: null }, error: new AuthApiError('internal detail', 400, 'invalid_credentials') })
      .mockResolvedValueOnce({ data: { user: null, session: null }, error: new AuthApiError('internal detail', 400, 'email_not_confirmed') })
    open('/auth', backend)
    const submit = await signInButton()
    enterCredentials()
    fireEvent.click(submit)
    expect((await screen.findByRole('alert')).textContent).toBe('The email or password is incorrect.')
    fireEvent.click(submit)
    await screen.findByText('Confirm your email using the link in your inbox, then sign in.')
    expect(screen.queryByText('internal detail')).toBeNull()
  })

  it('blocks repeat submissions and mode changes while the request is pending', async () => {
    const backend = mockAuth()
    const result = deferred<Awaited<ReturnType<AuthBackend['auth']['signInWithPassword']>>>()
    backend.auth.signInWithPassword.mockReturnValueOnce(result.promise)
    open('/auth', backend)
    const submit = await signInButton()
    const form = submit.closest('form')
    if (!form) throw new Error('Sign-in form is missing.')
    enterCredentials()
    fireEvent.submit(form)
    fireEvent.submit(form)
    expect((submit as HTMLButtonElement).disabled).toBe(true)
    expect((screen.getByRole('button', { name: 'Create an account' }) as HTMLButtonElement).disabled).toBe(true)
    expect(backend.auth.signInWithPassword).toHaveBeenCalledTimes(1)
    result.resolve({ data: { user: null, session: null }, error: new AuthApiError('Invalid login', 400, 'invalid_credentials') })
    await screen.findByText('The email or password is incorrect.')
  })

  it('shows email confirmation feedback and keeps an invitation return in the same tab', async () => {
    const backend = mockAuth()
    const app = open('/auth?returnTo=%2Fjoin%2Fsafe-code%3Fsource%3Dgroup', backend)
    fireEvent.click(await screen.findByRole('button', { name: 'Create an account' }))
    fireEvent.change(screen.getByLabelText('Display name'), { target: { value: 'Trip Traveller' } })
    enterCredentials()
    fireEvent.click(screen.getByRole('button', { name: 'Show password' }))
    expect(screen.getByLabelText('Password').getAttribute('type')).toBe('text')
    fireEvent.click(screen.getByRole('button', { name: 'Hide password' }))
    expect(screen.getByLabelText('Password').getAttribute('type')).toBe('password')
    fireEvent.click(screen.getByRole('button', { name: 'Create account' }))
    await screen.findByText(/Check your inbox/)
    expect(backend.auth.signUp).toHaveBeenCalledWith({
      email: 'traveller@example.test', password: 'test-password',
      options: { data: { display_name: 'Trip Traveller' }, emailRedirectTo: window.location.origin + '/auth' },
    })
    expect(screen.getByTestId('current-location').textContent).toContain('/auth')
    app.unmount()

    open('/auth?code=mock-confirmation', mockAuth(session))
    await screen.findByRole('heading', { name: 'Join a trip' })
    expect(screen.getByTestId('current-location').textContent).toBe('/join/safe-code?source=group')
    expect(window.sessionStorage.getItem('tripsplit.auth.return')).toBeNull()
  })

  it('signs in and returns to a safe internal path including a query and fragment', async () => {
    const backend = mockAuth()
    open('/join/safe-code?source=group#details', backend)
    const submit = await signInButton()
    enterCredentials()
    fireEvent.click(submit)
    await screen.findByRole('heading', { name: 'Join a trip' })
    expect(screen.getByTestId('current-location').textContent).toBe('/join/safe-code?source=group#details')
    await waitFor(() => expect(backend.ensureProfile).toHaveBeenCalledTimes(1))
  })

  it('restores a session, retries profile initialization and supports local logout', async () => {
    const backend = mockAuth(session)
    backend.ensureProfile.mockResolvedValueOnce({ data: null, error: 'missing profile' })
    open('/auth?returnTo=%2F%2Foutside.example.test', backend)
    await screen.findByRole('heading', { name: 'Your account' })
    expect((await screen.findByRole('alert')).textContent).toContain('couldn’t load your profile')
    fireEvent.click(screen.getByRole('button', { name: 'Retry profile setup' }))
    await screen.findByText('Traveller', { selector: 'strong' })
    fireEvent.click(screen.getByRole('button', { name: 'Sign out' }))
    await signInButton()
    expect(backend.auth.signOut).toHaveBeenCalledWith({ scope: 'local' })
    expect(screen.queryByText('traveller@example.test')).toBeNull()
  })

  it('drops protected content when an authenticated session expires', async () => {
    const backend = mockAuth(session)
    open('/join/safe-code', backend)
    await screen.findByRole('heading', { name: 'Join a trip' })
    act(() => backend.emit('SIGNED_OUT', null))
    await signInButton()
    expect(screen.queryByRole('heading', { name: 'Join a trip' })).toBeNull()
  })

  it('passes the display name to Supabase guest Auth and preserves the invitation return path', async () => {
    const backend = mockAuth()
    open('/join/phase-03-invite', backend)
    fireEvent.click(await screen.findByRole('button', { name: 'Continue as guest' }))
    expect(screen.getByText(/clearing browser storage/)).toBeTruthy()
    fireEvent.change(screen.getByLabelText('Display name'), { target: { value: 'Guest Traveller' } })
    fireEvent.click(screen.getByRole('button', { name: 'Start guest session' }))
    await screen.findByRole('heading', { name: 'Join a trip' })
    expect(backend.auth.signInAnonymously).toHaveBeenCalledWith({ options: { data: { display_name: 'Guest Traveller' } } })
    expect(screen.getByTestId('current-location').textContent).toBe('/join/phase-03-invite')
  })
})

it('persists and clears a session using the real Supabase SDK with mocked HTTP', async () => {
  const backing = new Map<string, string>()
  const mockFetch = vi.fn<typeof fetch>(async (input) => {
    const endpoint = new URL(String(input))
    if (endpoint.pathname.endsWith('/token')) return Response.json({ ...session, user: session.user })
    if (endpoint.pathname.endsWith('/logout')) return new Response(null, { status: 204 })
    throw new Error('Unexpected auth request.')
  })
  const options = {
    auth: {
      autoRefreshToken: false,
      persistSession: true,
      detectSessionInUrl: false,
      storageKey: 'tripsplit-sdk-test',
      storage: {
        getItem: (key: string) => backing.get(key) ?? null,
        setItem: (key: string, value: string) => { backing.set(key, value) },
        removeItem: (key: string) => { backing.delete(key) },
      },
    },
    global: { fetch: mockFetch },
  }
  const create = () => createClient('http://127.0.0.1:54321', 'sb_publishable_' + 'test'.repeat(6), options)
  const first = create()
  try {
    const { data, error } = await first.auth.signInWithPassword({ email: 'traveller@example.test', password: 'test-password' })
    expect(error).toBeNull()
    expect(data.session?.user.id).toBe(session.user.id)
  } finally {
    await first.auth.dispose()
  }

  const second = create()
  try {
    expect((await second.auth.getSession()).data.session?.user.id).toBe(session.user.id)
    expect((await second.auth.signOut({ scope: 'local' })).error).toBeNull()
    expect((await second.auth.getSession()).data.session).toBeNull()
    expect(backing.has('tripsplit-sdk-test')).toBe(false)
  } finally {
    await second.auth.dispose()
  }
})
