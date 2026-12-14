import { HashRouter, Navigate, Outlet, Route, Routes } from 'react-router-dom'
import { Loader2 } from 'lucide-react'
import { useAuth } from '@/contexts/AuthContext'
import { StudioShell } from '@/components/layout/StudioShell'
import { AuthPage } from '@/features/auth/AuthPage'
import { OnboardingPhotosPage } from '@/features/onboarding/OnboardingPhotosPage'
import { OnboardingStylePage } from '@/features/onboarding/OnboardingStylePage'
import { OnboardingMannequinPage } from '@/features/onboarding/OnboardingMannequinPage'
import { HomeDashboardPage } from '@/features/dashboard/HomeDashboardPage'
import { TryOnPage } from '@/features/try-on/TryOnPage'
import { OutfitDetailPage } from '@/features/try-on/OutfitDetailPage'
import { WardrobePage } from '@/features/wardrobe/WardrobePage'
import { WardrobeItemFormPage } from '@/features/wardrobe/WardrobeItemFormPage'
import { PhaseRoutePreview } from '@/features/shared/PhaseRoutePreview'

function ProtectedRoute() {
  const { user, isInitializing } = useAuth()

  if (isInitializing) {
    return (
      <div className="flex min-h-dvh flex-col items-center justify-center gap-3 bg-canvas text-ink">
        <Loader2 className="h-5 w-5 animate-spin text-bronze" />
        <p className="text-xs font-medium tracking-[0.1em] text-caption uppercase">
          Opening Atelier Studio...
        </p>
      </div>
    )
  }

  if (!user) {
    return <Navigate to="/auth" replace />
  }

  return <Outlet />
}

export function AppRouter() {
  const { isInitializing } = useAuth()

  // Wait for initial OAuth PKCE / hash token exchange before mounting HashRouter
  // so HashRouter never overwrites an incoming callback fragment.
  if (isInitializing) {
    return (
      <div className="flex min-h-dvh flex-col items-center justify-center gap-3 bg-canvas text-ink">
        <Loader2 className="h-5 w-5 animate-spin text-bronze" />
        <p className="text-xs font-medium tracking-[0.1em] text-caption uppercase">
          Initializing Atelier...
        </p>
      </div>
    )
  }

  return (
    <HashRouter>
      <Routes>
        {/* Screen 1: Account Creation & Login */}
        <Route path="/auth" element={<AuthPage />} />

        {/* Protected Studio & Onboarding Routes */}
        <Route element={<ProtectedRoute />}>
          <Route element={<StudioShell />}>
            {/* Screen 2: Onboarding Step 1 */}
            <Route path="/onboarding/photos" element={<OnboardingPhotosPage />} />

            {/* Screen 3: Onboarding Step 2 */}
            <Route path="/onboarding/style" element={<OnboardingStylePage />} />

            {/* Screen 4: Onboarding Step 3 */}
            <Route path="/onboarding/mannequin" element={<OnboardingMannequinPage />} />

            {/* Screen 5: Home Studio Dashboard */}
            <Route path="/" element={<HomeDashboardPage />} />

            {/* Screen 6: Instant Virtual Try-On Composer */}
            <Route path="/try-on" element={<TryOnPage />} />

            {/* Screen 7: Editorial Outfit Card Detail */}
            <Route path="/outfit/:id" element={<OutfitDetailPage />} />

            {/* Screen 8: Digital Wardrobe */}
            <Route path="/wardrobe" element={<WardrobePage />} />

            {/* Screen 9: Add & Edit Clothing Item */}
            <Route path="/wardrobe/new" element={<WardrobeItemFormPage />} />
            <Route path="/wardrobe/:id/edit" element={<WardrobeItemFormPage />} />

            {/* Screen 10: Outfit Builder Studio */}
            <Route
              path="/builder"
              element={
                <PhaseRoutePreview
                  phaseLabel="Phase 5 — Daily Trio & Outfit Builder"
                  eyebrow="Styling Board"
                  title="Outfit Builder Studio"
                  description="Compose outfits manually or with AI Auto-Style across a 5-slot styling tray paired with your live mannequin preview."
                  highlights={[
                    'Left wardrobe picker with selection badges + right 5-slot click/drag styling tray',
                    'Manual & Auto-Style modes tuned to Curitiba weather and occasion chips',
                  ]}
                />
              }
            />

            {/* Screen 11: Personal Lookbook */}
            <Route
              path="/lookbook"
              element={
                <PhaseRoutePreview
                  phaseLabel="Phase 6 — Lookbook, Wishlist & Portability"
                  eyebrow="Saved Archive"
                  title="Personal Lookbook & Wishlist Shelf"
                  description="3-column gallery of saved Editorial Outfit Cards with fixed uncropped portrait aspect, provenance filters, and 1-tap Wear This Today logging."
                  highlights={[
                    'Filter by All, Owned Only, Includes Store URLs, and Favorites',
                    '1-tap Wear This Today logging with comfort feedback chips',
                    'Wishlist Pix target-price tracking & "I bought it" wardrobe conversion',
                  ]}
                />
              }
            />

            {/* Screen 12: Profile, Mannequin & Settings */}
            <Route
              path="/settings"
              element={
                <PhaseRoutePreview
                  phaseLabel="Phase 6 — Lookbook, Wishlist & Portability"
                  eyebrow="Studio Configuration"
                  title="Profile, Mannequin Versions & Data Portability"
                  description="Manage Mannequin versions, Weekly Places, BR sizing defaults, Warm Alabaster / Obsidian Night theme, 1-tap JSON + ZIP export, and LGPD photo deletion."
                  highlights={[
                    'Mannequin version history (v1, v2, ...) & reference photo management',
                    'Warm Alabaster (#FAF9F7) ⇄ Obsidian Night (#141413) persisted preference',
                    'One-tap JSON + Photo ZIP backup export & instant LGPD deletion',
                  ]}
                />
              }
            />

            <Route path="*" element={<Navigate to="/" replace />} />
          </Route>
        </Route>
      </Routes>
    </HashRouter>
  )
}
