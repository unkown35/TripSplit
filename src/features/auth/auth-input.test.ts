import { describe, expect, it } from 'vitest'
import { readSupabaseConfig } from '../../lib/supabase/config'
import { safeReturnPath } from './auth-input'

describe('Supabase browser configuration', () => {
  const testKey = 'sb_publishable_' + 'test'.repeat(6)

  it('rejects missing, placeholder, or privileged credentials', () => {
    expect(readSupabaseConfig(undefined, undefined)).toBeNull()
    expect(readSupabaseConfig('https://project.example.test', 'your-publishable-key')).toBeNull()
    expect(readSupabaseConfig('https://project.example.test', 'sb_secret_' + 'test'.repeat(6))).toBeNull()
  })

  it('permits HTTPS and local development URLs without URL credentials or paths', () => {
    expect(readSupabaseConfig('https://project.example.test', testKey)?.url).toBe('https://project.example.test')
    expect(readSupabaseConfig('http://127.0.0.1:54321', testKey)?.url).toBe('http://127.0.0.1:54321')
    expect(readSupabaseConfig('http://project.example.test', testKey)).toBeNull()
    expect(readSupabaseConfig('https://user@project.example.test', testKey)).toBeNull()
    expect(readSupabaseConfig('https://project.example.test/auth', testKey)).toBeNull()
  })
})

describe('post-login return paths', () => {
  it('preserves trip and invitation path, query, and fragment', () => {
    expect(safeReturnPath('/join/token?source=group#details')).toBe('/join/token?source=group#details')
    expect(safeReturnPath('/trips/sample/itinerary?day=2')).toBe('/trips/sample/itinerary?day=2')
  })

  it.each([
    null,
    'https://outside.example.test/',
    '//outside.example.test',
    '/\\outside.example.test/',
    '/join/%5c%5coutside.example.test',
    '/join/%252Fother',
    '/join/%00outside',
    '/join/%',
    '/join/../auth',
    '/auth?returnTo=/auth',
  ])('falls back to the account for %s', (path) => {
    expect(safeReturnPath(path)).toBe('/account')
  })
})
