import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import type { Session, User } from '@supabase/supabase-js'
import { getOAuthRedirectUrl, isSupabaseConfigured, supabase } from '@/lib/supabase'
import type { ProfileRow, StudioTheme } from '@/types/database'
import { useTheme } from '@/contexts/ThemeContext'
import { extractFirstName } from '@/lib/formatters'

interface AuthContextValue {
  session: Session | null
  user: User | null
  profile: ProfileRow | null
  isInitializing: boolean
  authError: string | null
  clearAuthError: () => void
  signInWithGoogle: () => Promise<void>
  signInWithEmail: (email: string, password: string) => Promise<{ error: string | null }>
  signUpWithEmail: (
    email: string,
    password: string,
    displayName: string
  ) => Promise<{ error: string | null; requiresEmailConfirmation: boolean }>
  signOut: () => Promise<void>
  refreshProfile: () => Promise<void>
  syncThemePreference: (nextTheme: StudioTheme) => Promise<void>
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined)

function scrubOAuthCallbackParamsFromUrl(): void {
  if (typeof window === 'undefined') return
  const url = new URL(window.location.href)
  const hasPkceParams =
    url.searchParams.has('code') ||
    url.searchParams.has('error') ||
    url.searchParams.has('error_description')
  const hasImplicitHash =
    url.hash.includes('access_token=') || url.hash.includes('error_description=')

  if (!hasPkceParams && !hasImplicitHash) return

  url.searchParams.delete('code')
  url.searchParams.delete('error')
  url.searchParams.delete('error_code')
  url.searchParams.delete('error_description')

  const nextHash = hasImplicitHash ? '#/' : url.hash || '#/'
  const cleanUrl = `${url.pathname}${url.search}${nextHash}`
  window.history.replaceState({}, document.title, cleanUrl)
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const { setTheme } = useTheme()
  const [session, setSession] = useState<Session | null>(null)
  const [profile, setProfile] = useState<ProfileRow | null>(null)
  const [isInitializing, setIsInitializing] = useState<boolean>(true)
  const [authError, setAuthError] = useState<string | null>(null)

  const loadOrEnsureProfile = useCallback(
    async (activeUser: User): Promise<ProfileRow | null> => {
      if (!isSupabaseConfigured) return null

      const { data, error } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', activeUser.id)
        .maybeSingle()

      if (!error && data) {
        if (data.studio_theme === 'alabaster' || data.studio_theme === 'obsidian') {
          setTheme(data.studio_theme)
        }
        return data
      }

      // Fallback upsert if profile row was not yet created
      const fallbackName = extractFirstName(
        (activeUser.user_metadata?.given_name as string | undefined) ||
          (activeUser.user_metadata?.full_name as string | undefined) ||
          activeUser.email
      )

      const { data: created } = await supabase
        .from('profiles')
        .upsert({ id: activeUser.id, display_name: fallbackName }, { onConflict: 'id' })
        .select('*')
        .maybeSingle()

      return created ?? null
    },
    [setTheme]
  )

  useEffect(() => {
    if (!isSupabaseConfigured) {
      setIsInitializing(false)
      return
    }

    let mounted = true

    // Capture any OAuth error returned in query params before scrubbing
    const initialParams = new URLSearchParams(window.location.search)
    const oauthErrorDesc = initialParams.get('error_description')
    if (oauthErrorDesc) {
      setAuthError(oauthErrorDesc)
    }

    async function bootstrap() {
      try {
        const {
          data: { session: currentSession },
          error,
        } = await supabase.auth.getSession()

        if (!mounted) return

        if (error) {
          setAuthError(error.message)
        }

        setSession(currentSession)
        if (currentSession?.user) {
          const loadedProfile = await loadOrEnsureProfile(currentSession.user)
          if (mounted) setProfile(loadedProfile)
        }
      } finally {
        scrubOAuthCallbackParamsFromUrl()
        if (mounted) {
          setIsInitializing(false)
        }
      }
    }

    void bootstrap()

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, nextSession) => {
      if (!mounted) return
      setSession(nextSession)

      if (event === 'SIGNED_IN' || event === 'TOKEN_REFRESHED' || event === 'USER_UPDATED') {
        scrubOAuthCallbackParamsFromUrl()
        if (nextSession?.user) {
          void loadOrEnsureProfile(nextSession.user).then((loaded) => {
            if (mounted) setProfile(loaded)
          })
        }
      } else if (event === 'SIGNED_OUT') {
        setProfile(null)
      }
    })

    return () => {
      mounted = false
      subscription.unsubscribe()
    }
  }, [loadOrEnsureProfile])

  const clearAuthError = useCallback(() => setAuthError(null), [])

  const signInWithGoogle = useCallback(async () => {
    setAuthError(null)
    if (!isSupabaseConfigured) {
      setAuthError(
        'Supabase environment variables are missing. Configure VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in .env.local.'
      )
      return
    }

    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: getOAuthRedirectUrl(),
        queryParams: {
          access_type: 'offline',
          prompt: 'select_account',
        },
      },
    })

    if (error) {
      setAuthError(error.message)
    }
  }, [])

  const signInWithEmail = useCallback(async (email: string, password: string) => {
    setAuthError(null)
    if (!isSupabaseConfigured) {
      const msg = 'Supabase environment variables are not configured.'
      setAuthError(msg)
      return { error: msg }
    }

    const { error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    })

    if (error) {
      setAuthError(error.message)
      return { error: error.message }
    }
    return { error: null }
  }, [])

  const signUpWithEmail = useCallback(
    async (email: string, password: string, displayName: string) => {
      setAuthError(null)
      if (!isSupabaseConfigured) {
        const msg = 'Supabase environment variables are not configured.'
        setAuthError(msg)
        return { error: msg, requiresEmailConfirmation: false }
      }

      const cleanFirstName = displayName.trim().split(/\s+/)[0] || ''
      const { data, error } = await supabase.auth.signUp({
        email: email.trim(),
        password,
        options: {
          emailRedirectTo: getOAuthRedirectUrl(),
          data: {
            given_name: cleanFirstName,
            full_name: displayName.trim(),
          },
        },
      })

      if (error) {
        setAuthError(error.message)
        return { error: error.message, requiresEmailConfirmation: false }
      }

      const requiresEmailConfirmation = Boolean(data.user && !data.session)
      return { error: null, requiresEmailConfirmation }
    },
    []
  )

  const signOut = useCallback(async () => {
    await supabase.auth.signOut()
    setSession(null)
    setProfile(null)
  }, [])

  const refreshProfile = useCallback(async () => {
    if (!session?.user) return
    const loaded = await loadOrEnsureProfile(session.user)
    setProfile(loaded)
  }, [session?.user, loadOrEnsureProfile])

  const syncThemePreference = useCallback(
    async (nextTheme: StudioTheme) => {
      setTheme(nextTheme)
      if (!session?.user || !isSupabaseConfigured) return
      await supabase
        .from('profiles')
        .update({ studio_theme: nextTheme })
        .eq('id', session.user.id)
      setProfile((prev) => (prev ? { ...prev, studio_theme: nextTheme } : prev))
    },
    [session?.user, setTheme]
  )

  const value = useMemo<AuthContextValue>(
    () => ({
      session,
      user: session?.user ?? null,
      profile,
      isInitializing,
      authError,
      clearAuthError,
      signInWithGoogle,
      signInWithEmail,
      signUpWithEmail,
      signOut,
      refreshProfile,
      syncThemePreference,
    }),
    [
      session,
      profile,
      isInitializing,
      authError,
      clearAuthError,
      signInWithGoogle,
      signInWithEmail,
      signUpWithEmail,
      signOut,
      refreshProfile,
      syncThemePreference,
    ]
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext)
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider')
  }
  return ctx
}
