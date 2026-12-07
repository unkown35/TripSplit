export type AuthMode = 'login' | 'register'
export type AuthField = 'displayName' | 'email' | 'password'

const DEFAULT_RETURN = '/account'
const TAB_RETURN_KEY = 'tripsplit.auth.return'

export function safeReturnPath(candidate: string | null): string {
  if (!candidate || candidate.length > 2048 || !candidate.startsWith('/') ||
    candidate.startsWith('//') || /[\\\p{Cc}]/u.test(candidate)) return DEFAULT_RETURN

  try {
    const base = 'https://tripsplit.invalid'
    const url = new URL(candidate, base)
    if (url.origin !== base || /%(?:2f|5c|25)/i.test(url.pathname) ||
      /\p{Cc}/u.test(decodeURIComponent(url.pathname))) return DEFAULT_RETURN

    if (url.pathname !== DEFAULT_RETURN && !/^\/(?:trips|join)(?:\/|$)/.test(url.pathname)) return DEFAULT_RETURN
    return url.pathname + url.search + url.hash
  } catch {
    return DEFAULT_RETURN
  }
}

export function authPath(returnPath: string) {
  return '/auth?' + new URLSearchParams({ returnTo: safeReturnPath(returnPath) })
}

export function rememberEmailReturn(path: string | null) {
  try {
    if (path) window.sessionStorage.setItem(TAB_RETURN_KEY, safeReturnPath(path))
    else window.sessionStorage.removeItem(TAB_RETURN_KEY)
  } catch {
    // Auth navigation still works when tab storage is disabled.
  }
}

export function readEmailReturn() {
  try {
    return window.sessionStorage.getItem(TAB_RETURN_KEY)
  } catch {
    return null
  }
}

export function readAuthForm(form: HTMLFormElement, mode: AuthMode) {
  const values = new FormData(form)
  const displayName = String(values.get('displayName') ?? '').trim()
  const email = String(values.get('email') ?? '').trim()
  const password = String(values.get('password') ?? '')
  const errors: Partial<Record<AuthField, string>> = {}

  if (mode === 'register' && (displayName.length < 1 || displayName.length > 80 || /\p{Cc}/u.test(displayName))) {
    errors.displayName = 'Enter a display name between 1 and 80 characters.'
  }
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    errors.email = 'Enter a valid email address.'
  }
  if (!password) errors.password = 'Enter your password.'
  else if (mode === 'register' && (password.length < 8 || new TextEncoder().encode(password).length > 72)) {
    errors.password = 'Use at least 8 characters and no more than 72 UTF-8 bytes.'
  }

  return { displayName, email, password, errors }
}

export function authErrorMessage(error: { code?: string | undefined; status?: number | undefined }) {
  switch (error.code) {
    case 'invalid_credentials':
      return 'The email or password is incorrect.'
    case 'email_not_confirmed':
      return 'Confirm your email using the link in your inbox, then sign in.'
    case 'weak_password':
      return 'That password does not meet the account security requirements. Try a stronger password.'
    case 'signup_disabled':
      return 'New account registration is currently unavailable.'
    case 'captcha_failed':
      return 'The security check was rejected or expired. Complete the new check and try again.'
    case 'email_address_not_authorized':
      return 'Confirmation email cannot be sent to this address. You can continue as a guest.'
    case 'over_email_send_rate_limit':
    case 'over_request_rate_limit':
      return 'Too many attempts. Wait a few minutes before trying again.'
    default:
      return error.status === 429
        ? 'Too many attempts. Wait a few minutes before trying again.'
        : 'We couldn’t complete that request. Check your connection and try again.'
  }
}
