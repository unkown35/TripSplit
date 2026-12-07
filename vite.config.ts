import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { loadEnv } from 'vite'
import { defineConfig } from 'vitest/config'
import { isLiveSiteKey } from './src/features/auth/captcha-config.ts'
import { readSupabaseConfig } from './src/lib/supabase/config.ts'

export default defineConfig(({ command, mode }) => {
  if (command === 'build' && mode === 'hosting') {
    const env = loadEnv(mode, process.cwd(), 'VITE_')
    const backend = readSupabaseConfig(env.VITE_SUPABASE_URL, env.VITE_SUPABASE_PUBLISHABLE_KEY)
    if (backend?.url !== 'https://yimhxgpxxtfrzjicujiq.supabase.co') {
      throw new Error('Hosted builds require the verified TripSplit Supabase URL and its browser publishable key.')
    }
    if (!isLiveSiteKey(env.VITE_TURNSTILE_SITE_KEY)) {
      throw new Error('Hosted builds require a live public Turnstile site key. Dummy keys are for loopback development.')
    }
  }
  return {
    plugins: [react(), tailwindcss()],
    build: { license: { fileName: 'licenses/frontend.md' } },
    test: {
      environment: 'jsdom',
      setupFiles: ['./src/test/setup.ts'],
    },
  }
})
