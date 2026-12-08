import { Outlet } from 'react-router'
import { AuthProvider } from './AuthProvider'
import type { AuthBackend } from './auth-context'

export { AuthPage } from './AuthPage'

export default function AuthLayout({ backend }: { backend: AuthBackend | null | undefined }) {
  return <AuthProvider backend={backend}><Outlet /></AuthProvider>
}
