import { createClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY

export const supabaseConfigured = Boolean(url && key)

// Only the public (publishable) key lives here. It is safe in the browser:
// the security rules in the database decide what each login may see.
export const supabase = createClient(url || 'http://localhost', key || 'missing', {
  auth: {
    storageKey: 'calldesk-auth',
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: false,
  },
})

// The login's session id is inside the access token. The database uses it for "one device at a time".
export function sessionIdOf(accessToken: string): string | null {
  try {
    const part = accessToken.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')
    return JSON.parse(atob(part)).session_id ?? null
  } catch {
    return null
  }
}
