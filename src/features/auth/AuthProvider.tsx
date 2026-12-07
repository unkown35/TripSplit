import { isAuthSessionMissingError } from '@supabase/supabase-js'
import { useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import { supabase } from '../../lib/supabase/client'
import { AuthContext } from './auth-context'
import type { Access, AuthBackend, Profile, ProfileState } from './auth-context'

const client = supabase
const defaultBackend: AuthBackend | null = client && {
  auth: client.auth,
  ensureProfile: () => client.rpc('ensure_profile').single<Profile>(),
}

type AccessResult = { attempt: number; access: Access }
type ProfileResult = { userId: string; attempt: number; profile: ProfileState }

export function AuthProvider({
  children,
  backend = defaultBackend,
}: {
  children: ReactNode
  backend?: AuthBackend | null | undefined
}) {
  const [sessionAttempt, setSessionAttempt] = useState(0)
  const [profileAttempt, setProfileAttempt] = useState(0)
  const [accessResult, setAccessResult] = useState<AccessResult>()
  const [profileResult, setProfileResult] = useState<ProfileResult>()
  const access: Access = !backend
    ? { status: 'unavailable', reason: 'configuration' }
    : accessResult?.attempt === sessionAttempt ? accessResult.access : { status: 'loading' }
  const userId = access.status === 'ready' ? access.session?.user.id : undefined
  const profile: ProfileState = userId && profileResult?.userId === userId &&
    profileResult.attempt === profileAttempt ? profileResult.profile : { status: 'loading' }

  useEffect(() => {
    if (!backend) return
    let disposed = false
    let receivedChange = false

    function publish(access: Access) {
      if (!disposed) setAccessResult({ attempt: sessionAttempt, access })
    }

    const { data: { subscription } } = backend.auth.onAuthStateChange((event, session) => {
      if (event === 'INITIAL_SESSION') return
      receivedChange = true
      publish({ status: 'ready', session })
    })

    function fail() {
      if (!receivedChange) publish({ status: 'unavailable', reason: 'session' })
    }

    void backend.auth.getSession().then(({ data, error }) => {
      if (receivedChange) return
      if (error && !isAuthSessionMissingError(error) &&
        error.code !== 'refresh_token_not_found' && error.code !== 'session_not_found') {
        fail()
      } else {
        publish({ status: 'ready', session: data.session })
      }
    }).catch(fail)

    return () => {
      disposed = true
      subscription.unsubscribe()
    }
  }, [backend, sessionAttempt])

  useEffect(() => {
    if (!backend || !userId) return
    let disposed = false

    function complete(profile: ProfileState) {
      if (!disposed && userId) setProfileResult({ userId, attempt: profileAttempt, profile })
    }

    // Supabase calls auth listeners inside its session lock. Do profile I/O in a separate effect.
    void Promise.resolve().then(() => backend.ensureProfile()).then(({ data, error }) => {
      complete(data && !error && data.id === userId ? { status: 'ready', data } : { status: 'error' })
    }).catch(() => complete({ status: 'error' }))

    return () => { disposed = true }
  }, [backend, userId, profileAttempt])

  return (
    <AuthContext.Provider value={{
      backend, access, profile,
      retrySession: () => setSessionAttempt((attempt) => attempt + 1),
      retryProfile: () => setProfileAttempt((attempt) => attempt + 1),
    }}>
      {children}
    </AuthContext.Provider>
  )
}
