import { LogOut, UserRound } from 'lucide-react'
import { useRef, useState } from 'react'
import { useNavigate } from 'react-router'
import { ActionLink } from '../../components/ui/ActionLink'
import { useAuth } from './auth-context'

export function AccountPage() {
  const { access, backend, profile, retryProfile } = useAuth()
  const navigate = useNavigate()
  const busy = useRef(false)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState(false)

  if (!backend || access.status !== 'ready' || !access.session) return null
  const { session } = access
  const { auth } = backend

  async function signOut() {
    if (busy.current) return
    if (session.user.is_anonymous && !window.confirm('Signing out may permanently end access to this guest account. Sign out?')) return
    busy.current = true
    setError(false)
    setPending(true)
    try {
      const { error } = await auth.signOut({ scope: 'local' })
      if (error) setError(true)
      else void navigate('/auth', { replace: true })
    } catch {
      setError(true)
    } finally {
      busy.current = false
      setPending(false)
    }
  }

  return (
    <div className="container-page auth-shell">
      <section className="auth-panel" aria-labelledby="account-heading">
        <span className="icon-tile" aria-hidden="true"><UserRound size={21} /></span>
        <h1 id="account-heading">Your account</h1>
        {session.user.is_anonymous && <p className="auth-notice">Guest account. Signing out, clearing browser storage, or changing devices may end access.</p>}
        {session.user.email && <p className="auth-description">{session.user.email}</p>}
        {profile.status === 'ready' && <p className="auth-notice">Display name <strong>{profile.data.display_name}</strong></p>}
        {profile.status === 'loading' && <p className="auth-notice" role="status">Loading your profile…</p>}
        {profile.status === 'error' && (
          <div className="auth-status">
            <p className="auth-notice auth-notice--error" role="alert">Your session is active. TripSplit couldn’t load your profile.</p>
            <button className="action-link action-link--secondary" type="button" onClick={retryProfile}>Retry profile setup</button>
          </div>
        )}
        {error && <p className="auth-notice auth-notice--error" role="alert">We couldn’t sign you out. Try again.</p>}
        <div className="account-actions">
          <ActionLink to="/trips" variant="secondary">My trips</ActionLink>
          <button className="action-link action-link--primary" type="button" disabled={pending} onClick={() => void signOut()}>
            <LogOut size={18} aria-hidden="true" />{pending ? 'Signing out…' : 'Sign out'}
          </button>
        </div>
      </section>
    </div>
  )
}
