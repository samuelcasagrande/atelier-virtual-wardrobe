import { useState } from 'react'
import { Navigate } from 'react-router-dom'
import {
  AlertCircle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Loader2,
  Moon,
  ShieldCheck,
  Sun,
} from 'lucide-react'
import { useAuth } from '@/contexts/AuthContext'
import { useTheme } from '@/contexts/ThemeContext'
import { isSupabaseConfigured } from '@/lib/supabase'
import {
  EditorialOutfitCard,
  type EditorialOutfitPiece,
} from '@/components/outfit/EditorialOutfitCard'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'

const SHOWCASE_PIECES: EditorialOutfitPiece[] = [
  {
    id: 'auth-1',
    slot: 'outerwear',
    displayLabel: 'SUEDE BOMBER JACKET',
    slotSource: 'wardrobe',
    dominantHex: '#5C5349',
  },
  {
    id: 'auth-2',
    slot: 'tops',
    displayLabel: 'MERINO KNIT POLO',
    slotSource: 'url',
    dominantHex: '#EAE5DC',
    storeName: 'Renner',
    pixPrice: 179.9,
  },
  {
    id: 'auth-3',
    slot: 'bottoms',
    displayLabel: 'TAILORED WOOL TROUSERS',
    slotSource: 'wardrobe',
    dominantHex: '#2C2F36',
  },
  {
    id: 'auth-4',
    slot: 'shoes',
    displayLabel: 'LEATHER LOAFERS',
    slotSource: 'wardrobe',
    dominantHex: '#24211F',
  },
]

function GoogleMarkSvg() {
  return (
    <svg viewBox="0 0 24 24" className="h-[18px] w-[18px] shrink-0" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82Z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24Z"
      />
      <path
        fill="#FBBC05"
        d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29a11.99 11.99 0 0 0 0 10.76l3.98-3.09Z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96Z"
      />
    </svg>
  )
}

export function AuthPage() {
  const {
    user,
    profile,
    isInitializing,
    authError,
    clearAuthError,
    signInWithGoogle,
    signInWithEmail,
    signUpWithEmail,
  } = useAuth()
  const { theme, toggleTheme } = useTheme()

  const [isGoogleLoading, setIsGoogleLoading] = useState(false)
  const [showEmailForm, setShowEmailForm] = useState(false)
  const [emailMode, setEmailMode] = useState<'signin' | 'signup'>('signin')
  const [displayName, setDisplayName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [isEmailSubmitting, setIsEmailSubmitting] = useState(false)
  const [confirmationMessage, setConfirmationMessage] = useState<string | null>(null)

  if (!isInitializing && user) {
    const destination =
      profile && profile.onboarding_completed === false ? '/onboarding/photos' : '/'
    return <Navigate to={destination} replace />
  }

  const handleGoogleClick = async () => {
    clearAuthError()
    setConfirmationMessage(null)
    setIsGoogleLoading(true)
    await signInWithGoogle()
    setIsGoogleLoading(false)
  }

  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    clearAuthError()
    setConfirmationMessage(null)
    setIsEmailSubmitting(true)

    try {
      if (emailMode === 'signin') {
        await signInWithEmail(email, password)
      } else {
        const { error, requiresEmailConfirmation } = await signUpWithEmail(
          email,
          password,
          displayName
        )
        if (!error && requiresEmailConfirmation) {
          setConfirmationMessage(
            'Check your inbox to confirm your email address, then return to enter the studio.'
          )
        }
      }
    } finally {
      setIsEmailSubmitting(false)
    }
  }

  return (
    <div className="grid min-h-dvh grid-cols-1 bg-canvas text-ink lg:grid-cols-2">
      {/* LEFT 50%: Editorial Studio Showcase & Signature Card Preview */}
      <section className="flex flex-col justify-between border-b border-hairline bg-studio-well/45 p-6 sm:p-10 lg:border-r lg:border-b-0 lg:p-12">
        <div className="flex items-center justify-between">
          <div className="flex items-baseline gap-3">
            <span className="font-editorial text-[28px] leading-none tracking-[0.04em] text-ink">
              ATELIER
            </span>
            <span className="text-[11px] font-medium tracking-[0.12em] text-caption uppercase">
              Curitiba · Personal Studio
            </span>
          </div>

          <button
            type="button"
            onClick={toggleTheme}
            aria-label={
              theme === 'alabaster'
                ? 'Switch to Obsidian Night theme'
                : 'Switch to Warm Alabaster theme'
            }
            className="inline-flex h-9 items-center gap-2 rounded-full border border-hairline bg-surface px-3 text-xs font-medium text-secondary transition-studio hover:text-ink"
          >
            {theme === 'alabaster' ? (
              <>
                <Moon className="h-3.5 w-3.5 stroke-[1.5]" />
                <span>Obsidian Night</span>
              </>
            ) : (
              <>
                <Sun className="h-3.5 w-3.5 stroke-[1.5]" />
                <span>Warm Alabaster</span>
              </>
            )}
          </button>
        </div>

        <div className="my-8 mx-auto w-full max-w-[520px] space-y-6">
          <div className="space-y-2.5">
            <Badge variant="verified">Identity-Locked Virtual Mannequin</Badge>
            <h1 className="font-editorial text-[34px] leading-[1.1] text-ink sm:text-[44px]">
              Your real wardrobe, styled with online store pieces before you buy.
            </h1>
            <p className="text-[14.5px] leading-relaxed text-secondary">
              Paste any product link from Renner, C&amp;A, Zara, or the web and preview it on your approved mannequin alongside clothes you already own.
            </p>
          </div>

          {/* Signature Two-Column Editorial Outfit Card */}
          <EditorialOutfitCard
            ownerName="SAMUEL"
            mannequinVersion={1}
            occasion="Curitiba · 19°C"
            pieces={SHOWCASE_PIECES}
            qaStatus="verified"
            variant="compact"
          />
        </div>

        <div className="flex items-start gap-2.5 text-xs leading-relaxed text-caption">
          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 stroke-[1.6] text-sage" />
          <p>
            LGPD Private Architecture: Your 5 reference photos live in private, folder-isolated storage with signed URLs—never public, never used for model training, and deletable in one tap.
          </p>
        </div>
      </section>

      {/* RIGHT 50%: Primary Google OAuth + Collapsible Email/Password Fallback */}
      <section className="flex flex-col items-center justify-center bg-canvas p-6 sm:p-12">
        <div className="w-full max-w-[420px] space-y-7">
          <div className="space-y-2">
            <p className="text-[11px] font-semibold tracking-[0.12em] text-caption uppercase">
              Private Styling Account
            </p>
            <h2 className="font-editorial text-[34px] leading-tight text-ink">
              Enter the Studio
            </h2>
            <p className="text-sm text-secondary">
              Sign in to access your identity-locked mannequin, digital wardrobe, and daily Curitiba looks.
            </p>
          </div>

          {!isSupabaseConfigured && (
            <div className="rounded-[10px] border border-drift/30 bg-drift-tint p-3.5 text-xs leading-relaxed text-drift">
              <strong>Configuration Required:</strong> Copy <code>.env.example</code> to{' '}
              <code>.env.local</code> with your <code>VITE_SUPABASE_URL</code> and{' '}
              <code>VITE_SUPABASE_ANON_KEY</code>.
            </div>
          )}

          {authError && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-[10px] border border-drift/30 bg-drift-tint p-3.5 text-[13px] leading-snug text-drift"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 stroke-[1.75]" />
              <span>{authError}</span>
            </div>
          )}

          {confirmationMessage && (
            <div
              role="status"
              className="flex items-start gap-2.5 rounded-[10px] border border-sage/30 bg-sage-tint p-3.5 text-[13px] leading-snug text-ink"
            >
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 stroke-[1.75] text-sage" />
              <span>{confirmationMessage}</span>
            </div>
          )}

          {/* Primary 1-Click Google OAuth CTA */}
          <div className="space-y-3">
            <button
              type="button"
              onClick={() => void handleGoogleClick()}
              disabled={isGoogleLoading || isInitializing}
              className="flex h-12 w-full items-center justify-center gap-3 rounded-[8px] border border-hairline bg-surface px-5 text-[14.5px] font-semibold text-ink shadow-2xs transition-studio hover:bg-studio-well/65 disabled:opacity-50"
            >
              {isGoogleLoading ? (
                <Loader2 className="h-4 w-4 animate-spin text-secondary" />
              ) : (
                <GoogleMarkSvg />
              )}
              <span>Continue with Google</span>
            </button>

            <p className="text-center text-xs text-caption">
              Recommended 1-click sign-in &amp; account creation via Supabase Auth
            </p>
          </div>

          {/* Hairline Divider + Collapsible Email/Password Fallback */}
          <div className="border-t border-hairline pt-5">
            <button
              type="button"
              onClick={() => {
                clearAuthError()
                setShowEmailForm((prev) => !prev)
              }}
              aria-expanded={showEmailForm}
              className="flex w-full items-center justify-between rounded-[8px] px-2 py-1.5 text-xs font-medium text-secondary transition-studio hover:bg-studio-well/50 hover:text-ink"
            >
              <span>Use email and password instead</span>
              {showEmailForm ? (
                <ChevronUp className="h-4 w-4 stroke-[1.5]" />
              ) : (
                <ChevronDown className="h-4 w-4 stroke-[1.5]" />
              )}
            </button>

            {showEmailForm && (
              <form
                onSubmit={(e) => void handleEmailSubmit(e)}
                className="mt-4 space-y-4 rounded-[12px] border border-hairline bg-surface p-5"
              >
                {/* Segmented Mode Toggle */}
                <div className="grid grid-cols-2 rounded-[8px] border border-hairline bg-canvas p-1 text-xs font-medium">
                  <button
                    type="button"
                    onClick={() => {
                      clearAuthError()
                      setEmailMode('signin')
                    }}
                    className={`h-8 rounded-[6px] transition-studio ${
                      emailMode === 'signin'
                        ? 'bg-surface font-semibold text-ink shadow-2xs'
                        : 'text-secondary hover:text-ink'
                    }`}
                  >
                    Sign In
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      clearAuthError()
                      setEmailMode('signup')
                    }}
                    className={`h-8 rounded-[6px] transition-studio ${
                      emailMode === 'signup'
                        ? 'bg-surface font-semibold text-ink shadow-2xs'
                        : 'text-secondary hover:text-ink'
                    }`}
                  >
                    Create Account
                  </button>
                </div>

                {emailMode === 'signup' && (
                  <div className="space-y-1.5">
                    <label
                      htmlFor="auth-first-name"
                      className="block text-xs font-medium text-secondary"
                    >
                      First Name (printed on Outfit Cards)
                    </label>
                    <input
                      id="auth-first-name"
                      type="text"
                      required
                      value={displayName}
                      onChange={(e) => setDisplayName(e.target.value)}
                      placeholder="Samuel"
                      autoComplete="given-name"
                      className="h-10 w-full rounded-[8px] border border-hairline bg-canvas px-3 text-sm text-ink placeholder:text-caption"
                    />
                  </div>
                )}

                <div className="space-y-1.5">
                  <label
                    htmlFor="auth-email"
                    className="block text-xs font-medium text-secondary"
                  >
                    Email Address
                  </label>
                  <input
                    id="auth-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    autoComplete="email"
                    className="h-10 w-full rounded-[8px] border border-hairline bg-canvas px-3 text-sm text-ink placeholder:text-caption"
                  />
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="auth-password"
                    className="block text-xs font-medium text-secondary"
                  >
                    Password
                  </label>
                  <input
                    id="auth-password"
                    type="password"
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    autoComplete={
                      emailMode === 'signin' ? 'current-password' : 'new-password'
                    }
                    className="h-10 w-full rounded-[8px] border border-hairline bg-canvas px-3 text-sm text-ink placeholder:text-caption"
                  />
                </div>

                <Button
                  type="submit"
                  variant="primary"
                  size="lg"
                  disabled={isEmailSubmitting}
                  className="w-full"
                >
                  {isEmailSubmitting && <Loader2 className="h-4 w-4 animate-spin" />}
                  <span>
                    {emailMode === 'signin' ? 'Sign In with Email' : 'Create Studio Account'}
                  </span>
                </Button>
              </form>
            )}
          </div>
        </div>
      </section>
    </div>
  )
}
