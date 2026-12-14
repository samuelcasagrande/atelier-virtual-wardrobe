import { createClient } from '@supabase/supabase-js'
import type { Database } from '@/types/database'

const rawUrl = import.meta.env.VITE_SUPABASE_URL as string | undefined
const rawKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined

export const isSupabaseConfigured = Boolean(
  rawUrl &&
    rawKey &&
    !rawUrl.includes('your-project-ref') &&
    !rawKey.includes('your_key_here')
)

const supabaseUrl = isSupabaseConfigured
  ? rawUrl!
  : 'https://placeholder.supabase.co'
const supabaseAnonKey = isSupabaseConfigured
  ? rawKey!
  : 'sb_publishable_placeholder_key'

export const supabase = createClient<Database>(supabaseUrl, supabaseAnonKey, {
  auth: {
    flowType: 'pkce',
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: true,
    storageKey: 'atelier-supabase-auth',
  },
})

/**
 * Computes the exact origin + base directory URL without hash fragments
 * so Supabase PKCE redirects cleanly on both localhost and GitHub Pages
 * (`https://samuelcasagrande.github.io/atelier-virtual-wardrobe/`).
 */
export function getOAuthRedirectUrl(): string {
  const cleanPathname = window.location.pathname.replace(/index\.html$/i, '')
  const normalizedPath = cleanPathname.endsWith('/')
    ? cleanPathname
    : `${cleanPathname}/`
  return `${window.location.origin}${normalizedPath}`
}
