import { expect, it } from 'vitest'
import { captchaPolicy, isLiveSiteKey } from './captcha-config'

it('permits missing or dummy site keys only on loopback outside hosted builds', () => {
  const dummy = '1x00000000000000000000AA'
  expect(captchaPolicy(undefined, '127.0.0.1')).toEqual({ mode: 'local' })
  expect(captchaPolicy(dummy, 'localhost')).toEqual({ mode: 'widget', siteKey: dummy })
  expect(captchaPolicy(dummy, 'localhost', true)).toEqual({ mode: 'unavailable' })
  expect(captchaPolicy(dummy, 'public.example.test')).toEqual({ mode: 'unavailable' })
  expect(captchaPolicy(undefined, 'public.example.test')).toEqual({ mode: 'unavailable' })
  expect(isLiveSiteKey(dummy)).toBe(false)
})

it('accepts the public key shape and rejects placeholders and longer secrets', () => {
  const example = '0x' + 'X'.repeat(22)
  expect(captchaPolicy(example, 'public.example.test', true)).toEqual({ mode: 'widget', siteKey: example })
  expect(isLiveSiteKey('your-turnstile-public-site-key')).toBe(false)
  expect(isLiveSiteKey('0x' + 'X'.repeat(36))).toBe(false)
})
