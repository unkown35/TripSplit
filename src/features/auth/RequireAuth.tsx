import { Navigate, Outlet, useLocation } from 'react-router'
import { useAuth } from './auth-context'
import { authPath } from './auth-input'

export function RequireAuth() {
  const { pathname, search, hash } = useLocation()
  const { access, retrySession } = useAuth()

  if (access.status === 'loading') {
    return <div className="container-page auth-shell"><p role="status">Checking your session…</p></div>
  }
  if (access.status === 'unavailable' && access.reason === 'session') {
    return (
      <div className="container-page auth-shell">
        <p role="alert">We couldn’t restore your session. Check your connection and try again.</p>
        <button className="action-link action-link--secondary" type="button" onClick={retrySession}>Try again</button>
      </div>
    )
  }
  if (access.status !== 'ready' || !access.session) {
    return <Navigate replace to={authPath(pathname + search + hash)} />
  }
  return <Outlet />
}
