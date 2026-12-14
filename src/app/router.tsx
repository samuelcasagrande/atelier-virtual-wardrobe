import { HashRouter, Navigate, Outlet, Route, Routes } from 'react-router-dom'
import { Loader2 } from 'lucide-react'
import { useAuth } from '@/contexts/AuthContext'
import { StudioShell } from '@/components/layout/StudioShell'
import { AuthPage } from '@/features/auth/AuthPage'
import { HomeDashboardPage } from '@/features/dashboard/HomeDashboardPage'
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
            <Route
              path="/onboarding/photos"
              element={
                <PhaseRoutePreview
                  phaseLabel="Phase 2 — Onboarding & Mannequin Studio"
                  eyebrow="Onboarding · Step 1 of 3"
                  title="Identity & Gender-Adaptive 5-Photo Capture"
                  description="Upload 5 private reference angles with dynamic Male | Female pose-guide silhouettes, Brazilian sizing presets (P/M/G, 38/40/42, BR shoes), and client-side WebP compression."
                  highlights={[
                    'Male | Female selector dynamically swapping all 5 SVG pose guides & BR sizing presets',
                    'First Name input printed bold & centered on every Editorial Outfit Card',
                    'Private mannequin-refs bucket upload with instant LGPD deletion guarantee',
                  ]}
                />
              }
            />

            {/* Screen 3: Onboarding Step 2 */}
            <Route
              path="/onboarding/style"
              element={
                <PhaseRoutePreview
                  phaseLabel="Phase 2 — Onboarding & Mannequin Studio"
                  eyebrow="Onboarding · Step 2 of 3"
                  title="Style Archetypes, Places & Weekly Schedule"
                  description="Configure your style archetypes, fit preference, hard constraints (No prints, R$ budget ceiling), preferred Brazilian stores, and Curitiba weekly places."
                  highlights={[
                    'Editable Weekly Places: Home Office, School Run, Saturday Church, Family Outing',
                    'Hard constraints & preferred retailers (Renner, C&A, Zara)',
                    'Curitiba, Brazil (-25.4284, -49.2733) hourly weather calibration',
                  ]}
                />
              }
            />

            {/* Screen 4: Onboarding Step 3 */}
            <Route
              path="/onboarding/mannequin"
              element={
                <PhaseRoutePreview
                  phaseLabel="Phase 2 — Onboarding & Mannequin Studio"
                  eyebrow="Onboarding · Step 3 of 3"
                  title="Virtual Mannequin Review & Approval Gate"
                  description="Inspect Front, 45°, and Side renders on the #E2E1DF seamless cyclorama before locking Mannequin v1 as your permanent styling anchor."
                  highlights={[
                    'Versioned identity lock (v1, v2, ...) — never silently overwritten',
                    'Explicit approval gate + "This doesn\'t look like me" retake guidance',
                    'Starter neutral studio outfit verification',
                  ]}
                />
              }
            />

            {/* Screen 5: Home Studio Dashboard */}
            <Route path="/" element={<HomeDashboardPage />} />

            {/* Screen 6: Instant Virtual Try-On Composer */}
            <Route
              path="/try-on"
              element={
                <PhaseRoutePreview
                  phaseLabel="Phase 4 — Virtual Try-On & Share Engine"
                  eyebrow="Virtual Try-On Studio"
                  title="Instant Store URL + Owned Wardrobe Try-On"
                  description="Combine 1 to 5 online store product URLs with owned garments from your clean closet and render them live onto your identity-locked Editorial Outfit Card."
                  highlights={[
                    '42% 5-slot composer (Paste URL | My Wardrobe | Auto-Fill) + 58% live Editorial Outfit Card',
                    'Pix vs. Card vs. Installments R$ tabular pricing & HTTP 403 screenshot paste fallback',
                    'Pluggable Edge Function pipeline (manual_bridge $0 dev mode + gemini-nano-banana-3)',
                  ]}
                />
              }
            />

            {/* Screen 7: Editorial Outfit Card Detail */}
            <Route
              path="/outfit/:id"
              element={
                <PhaseRoutePreview
                  phaseLabel="Phase 4 — Virtual Try-On & Share Engine"
                  eyebrow="Outfit Inspector & Export"
                  title="Editorial Outfit Card Detail & Truth Slider"
                  description="Inspect piece provenance, verify Color-Truth swatch pairs, compare before/after renders, and export crisp 4:5 Editorial, 9:16 Story, or Spec Sheet PNGs."
                  highlights={[
                    'Color-Truth Swatch Pair + Identity Locked provenance strip',
                    '"I bought it" 1-tap promotion from Wishlist shelf to Owned Wardrobe',
                    'Copy Image to clipboard (WhatsApp Web / DMs) + native mobile Web Share API',
                  ]}
                />
              }
            />

            {/* Screen 8: Digital Wardrobe */}
            <Route
              path="/wardrobe"
              element={
                <PhaseRoutePreview
                  phaseLabel="Phase 3 — Digital Wardrobe"
                  eyebrow="Owned Closet"
                  title="Digital Wardrobe & Laundry Status"
                  description="4-column editorial catalog of owned clothes with BR size, color, weather, and brand filters, gap insights, cost-per-wear, and 1-tap Laundry / Drying / Clean toggles."
                  highlights={[
                    'Strict separation between Owned Wardrobe and Store URL Wishlist items',
                    '1-tap Mark Laundry / Drying / Clean drawer (auto-excluded from Daily Trio while drying)',
                    'Tabular R$ cost-per-wear & wear count tracking',
                  ]}
                />
              }
            />

            {/* Screen 9: Add & Edit Clothing Item */}
            <Route
              path="/wardrobe/new"
              element={
                <PhaseRoutePreview
                  phaseLabel="Phase 3 — Digital Wardrobe"
                  eyebrow="Catalog Studio"
                  title="Add Clothing Item & Studio Flat-Lay Cutout"
                  description="Upload a garment photo or autofill from a store URL, toggle between Studio Flat-Lay and Original Photo, and auto-tag color hex, fabric, and Curitiba weather suitability."
                  highlights={[
                    'Studio Flat-Lay ⇄ Original Photo toggle with color-truth verification indicator',
                    'Server-side extract-product-url autofill for Renner, C&A, and JSON-LD stores',
                    'Client-side WebP ≤ 1200px compression prior to private bucket upload',
                  ]}
                />
              }
            />
            <Route
              path="/wardrobe/:id/edit"
              element={
                <PhaseRoutePreview
                  phaseLabel="Phase 3 — Digital Wardrobe"
                  eyebrow="Catalog Studio"
                  title="Edit Clothing Item"
                  description="Update garment metadata, Brazilian sizing, fabric notes, and color-verified studio flat-lay cutouts."
                  highlights={[
                    'Editable BR size, price paid (tabular R$), purchase date, and weather/occasion tags',
                  ]}
                />
              }
            />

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
