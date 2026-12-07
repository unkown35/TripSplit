const loopbacks = new Set(['localhost', '127.0.0.1', '[::1]'])
const dummySiteKey = /^[123]x0{20}[A-Z]{2}$/

// A Turnstile site key is 24 characters. Secret keys are longer.
export function isLiveSiteKey(value: string | undefined) {
  return !!value && /^0x[\w-]{22}$/.test(value)
}

export function captchaPolicy(value: string | undefined, hostname: string, hosted = false) {
  const local = !hosted && loopbacks.has(hostname)
  if (value && (isLiveSiteKey(value) || (local && dummySiteKey.test(value)))) return { mode: 'widget', siteKey: value } as const
  if (local && !value) return { mode: 'local' } as const
  return { mode: 'unavailable' } as const
}
