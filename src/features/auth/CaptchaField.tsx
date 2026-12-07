import { Turnstile } from '@marsidev/react-turnstile'
import type { useCaptcha } from './use-captcha'

export function CaptchaField({ captcha, pending, purpose }: {
  captcha: ReturnType<typeof useCaptcha>; pending: boolean; purpose: 'guest' | 'register' | 'login'
}) {
  if (captcha.policy.mode === 'local') return null
  if (captcha.policy.mode === 'unavailable') return <p className="auth-notice auth-notice--error" role="alert">
    The security check is unavailable. Contact the site owner if this persists.
  </p>
  return <div className="auth-challenge">
    <Turnstile key={captcha.attempt} siteKey={captcha.policy.siteKey}
      options={{ action: purpose, size: 'compact', theme: 'light', retry: 'never',
        refreshExpired: 'never', refreshTimeout: 'never', responseField: false }}
      scriptOptions={{onError: captcha.scriptFailed}}
      onWidgetLoad={captcha.markLoaded}
      onSuccess={captcha.accept}
      onExpire={() => captcha.fail('The security check expired. Start a new check to continue.')}
      onTimeout={() => captcha.fail('The security check timed out. Start a new check to continue.')}
      onUnsupported={() => captcha.fail('This browser cannot run the security check. Try a supported browser.')}
      onError={() => captcha.fail('The security check failed. Try again.')} />
    {!captcha.loaded && !captcha.error && <p className="auth-hint" role="status">Loading security check…</p>}
    {captcha.error && <div className="auth-status">
      <p className="auth-notice auth-notice--error" role="alert">{captcha.error}</p>
      <button className="action-link action-link--secondary" type="button" disabled={pending}
        onClick={captcha.reload ? () => window.location.reload() : captcha.reset}>
        {captcha.reload ? 'Reload sign-in page' : 'Restart security check'}
      </button>
    </div>}
  </div>
}
