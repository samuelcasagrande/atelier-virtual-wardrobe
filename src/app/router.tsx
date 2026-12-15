import { lazy, Suspense } from 'react'
import { HashRouter, Navigate, Outlet, Route, Routes } from 'react-router-dom'
import { Loader2 } from 'lucide-react'
import { useAuth } from '@/contexts/AuthContext'
import { StudioShell } from '@/components/layout/StudioShell'
import { AuthPage } from '@/features/auth/AuthPage'
import { HomeDashboardPage } from '@/features/dashboard/HomeDashboardPage'

const OnboardingPhotosPage = lazy(() =>
  import('@/features/onboarding/OnboardingPhotosPage').then((m) => ({
    default: m.OnboardingPhotosPage,
  }))
)
const OnboardingStylePage = lazy(() =>
  import('@/features/onboarding/OnboardingStylePage').then((m) => ({
    default: m.OnboardingStylePage,
  }))
)
const OnboardingMannequinPage = lazy(() =>
  import('@/features/onboarding/OnboardingMannequinPage').then((m) => ({
    default: m.OnboardingMannequinPage,
  }))
)
const TryOnPage = lazy(() =>
  import('@/features/try-on/TryOnPage').then((m) => ({ default: m.TryOnPage }))
)
const OutfitDetailPage = lazy(() =>
  import('@/features/try-on/OutfitDetailPage').then((m) => ({
    default: m.OutfitDetailPage,
  }))
)
const WardrobePage = lazy(() =>
  import('@/features/wardrobe/WardrobePage').then((m) => ({
    default: m.WardrobePage,
  }))
)
const WardrobeItemFormPage = lazy(() =>
  import('@/features/wardrobe/WardrobeItemFormPage').then((m) => ({
    default: m.WardrobeItemFormPage,
  }))
)
const BuilderPage = lazy(() =>
  import('@/features/builder/BuilderPage').then((m) => ({
    default: m.BuilderPage,
  }))
)
const LookbookPage = lazy(() =>
  import('@/features/lookbook/LookbookPage').then((m) => ({
    default: m.LookbookPage,
  }))
)
const SettingsPage = lazy(() =>
  import('@/features/settings/SettingsPage').then((m) => ({
    default: m.SettingsPage,
  }))
)

function RouteLoadingFallback() {
  return (
    <div className="flex min-h-[320px] flex-col items-center justify-center gap-3 text-ink">
      <Loader2 className="h-5 w-5 animate-spin text-bronze" />
      <p className="text-xs font-medium tracking-[0.1em] text-caption uppercase">
        Loading Studio Workspace...
      </p>
    </div>
  )
}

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
      <Suspense fallback={<RouteLoadingFallback />}>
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
              <Route path="/builder" element={<BuilderPage />} />

              {/* Screen 11: Personal Lookbook & Wishlist Shelf */}
              <Route path="/lookbook" element={<LookbookPage />} />

              {/* Screen 12: Profile, Mannequin & Settings */}
              <Route path="/settings" element={<SettingsPage />} />

              <Route path="*" element={<Navigate to="/" replace />} />
            </Route>
          </Route>
        </Routes>
      </Suspense>
    </HashRouter>
  )
}
