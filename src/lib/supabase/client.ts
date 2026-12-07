import { createClient } from '@supabase/supabase-js'
import { readSupabaseConfig } from './config'
import type { Database } from './database.types'

const config = readSupabaseConfig(
  import.meta.env.VITE_SUPABASE_URL,
  import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,
)

export const supabase = config && createClient<Database>(config.url, config.key, {
  auth: {
    flowType: 'pkce',
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: true,
  },
})
