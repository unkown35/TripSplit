import type { Session, SupabaseClient } from '@supabase/supabase-js'
import { createContext, useContext } from 'react'
import type { Database } from '../../lib/supabase/database.types'

export type Profile = Database['public']['Tables']['profiles']['Row']
export type AuthBackend = {
  auth: Pick<SupabaseClient<Database>['auth'], 'getSession' | 'onAuthStateChange' | 'signInWithPassword' | 'signUp' | 'signOut'>
    & Partial<Pick<SupabaseClient<Database>['auth'], 'signInAnonymously'>>
  ensureProfile: () => PromiseLike<{ data: Profile | null; error: unknown }>
}

export type Access =
  | { status: 'loading' }
  | { status: 'unavailable'; reason: 'configuration' | 'session' }
  | { status: 'ready'; session: Session | null }

export type ProfileState =
  | { status: 'loading' }
  | { status: 'error' }
  | { status: 'ready'; data: Profile }

export const AuthContext = createContext<{
  backend: AuthBackend | null
  access: Access
  profile: ProfileState
  retrySession: () => void
  retryProfile: () => void
} | null>(null)

export function useAuth() {
  const auth = useContext(AuthContext)
  if (!auth) throw new Error('TripSplit auth provider is missing.')
  return auth
}
