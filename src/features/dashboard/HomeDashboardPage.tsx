import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  CloudRain,
  Layers,
  Loader2,
  Plus,
  RefreshCw,
  Shirt,
  Sparkles,
  Sun,
  UserCheck,
  WifiOff,
} from 'lucide-react'
import { useAuth } from '@/contexts/AuthContext'
import { useMannequinStudio } from '@/hooks/useMannequinStudio'
import { usePrivateSignedUrls } from '@/hooks/usePrivateSignedUrls'
import { useWardrobe } from '@/hooks/useWardrobe'
import { useDailyStylist, type DailyTrioLook } from '@/hooks/useDailyStylist'
import { useOutfitsAndWishlist } from '@/hooks/useOutfitsAndWishlist'
import {
  EditorialOutfitCard,
  type EditorialOutfitPiece,
} from '@/components/outfit/EditorialOutfitCard'
import { ShareOutfitModal } from '@/components/outfit/ShareOutfitModal'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { extractFirstName, formatTemperature } from '@/lib/formatters'
import type { TempUnit, WeeklySchedulePlace } from '@/types/database'

const DEFAULT_PLACES: WeeklySchedulePlace[] = [
  {
    id: 'home_office',
    label: 'Home Office',
    days: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'],
    time: 'Daytime',
  },
  {
    id: 'school_run',
    label: 'School Run',
    days: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'],
    time: 'Daytime',
  },
  {
    id: 'church',
    label: 'Saturday Church',
    days: ['Sat'],
    time: 'Morning',
  },
  {
    id: 'family_outing',
    label: 'Family Outing',
    days: ['Sat', 'Sun'],
    time: 'Daytime & Evening',
  },
]

const WEEKDAY_TOKENS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const

function parseSchedulePlaces(raw: unknown): WeeklySchedulePlace[] {
  if (!Array.isArray(raw) || raw.length === 0) return DEFAULT_PLACES
  const parsed = raw
    .filter((x): x is Record<string, unknown> => Boolean(x && typeof x === 'object'))
    .map((x, idx) => ({
      id: typeof x.id === 'string' && x.id ? x.id : `place_${idx}`,
      label: typeof x.label === 'string' && x.label ? x.label : 'Occasion',
      days: Array.isArray(x.days)
        ? x.days.filter((d): d is string => typeof d === 'string')
        : ['Mon'],
      time: typeof x.time === 'string' ? x.time : 'Daytime',
    }))
  return parsed.length > 0 ? parsed : DEFAULT_PLACES
}

export function HomeDashboardPage() {
  const { user, profile } = useAuth()
  const { activeMannequin, workingMannequin, urlNonce } = useMannequinStudio()
  const { items: wardrobeItems, signedUrlMap: wardrobeSignedUrls } = useWardrobe()
  const {
    outfits,
    wishlistItems,
    saveQuickOutfitCombo,
  } = useOutfitsAndWishlist()

  const navigate = useNavigate()
  const [tryOnUrl, setTryOnUrl] = useState('')
  const [autoCompleteWardrobe, setAutoCompleteWardrobe] = useState(true)
  const [seed, setSeed] = useState(0)
  const [shareLook, setShareLook] = useState<DailyTrioLook | null>(null)
  const [openingLookId, setOpeningLookId] = useState<string | null>(null)

  const schedulePlaces = useMemo(
    () => parseSchedulePlaces(profile?.weekly_schedule),
    [profile?.weekly_schedule]
  )

  const todayWeekday = WEEKDAY_TOKENS[new Date().getDay()]
  const defaultOccasion = useMemo(() => {
    const match = schedulePlaces.find((p) => p.days.includes(todayWeekday))
    return match?.label ?? schedulePlaces[0]?.label ?? 'Home Office'
  }, [schedulePlaces, todayWeekday])

  const [selectedOccasion, setSelectedOccasion] = useState<string>('')
  const activeOccasion = selectedOccasion || defaultOccasion

  const {
    data: stylistData,
    isLoading: isLoadingStylist,
    isFetching: isFetchingStylist,
    isOfflineOrStale,
  } = useDailyStylist(activeOccasion, seed)

  const targetMannequin = activeMannequin ?? workingMannequin
  const { data: mannequinSignedUrls = {} } = usePrivateSignedUrls(
    'mannequin-renders',
    [targetMannequin?.render_front_path],
    urlNonce
  )

  const ownerName = extractFirstName(
    profile?.display_name ||
      (user?.user_metadata?.given_name as string | undefined) ||
      (user?.user_metadata?.full_name as string | undefined) ||
      user?.email ||
      'SAMUEL'
  )

  const activeGender = profile?.gender === 'female' ? 'female' : 'male'
  const activeVersion = targetMannequin?.version ?? 1
  const activeMannequinUrl = targetMannequin?.render_front_path
    ? mannequinSignedUrls[targetMannequin.render_front_path] ?? null
    : null
  const onboardingCompleted = Boolean(profile?.onboarding_completed)
  const tempUnit: TempUnit = profile?.temp_unit === 'F' ? 'F' : 'C'

  const cleanCount = wardrobeItems.filter(
    (i) => (i.laundry_status ?? 'clean') === 'clean'
  ).length
  const careCount = wardrobeItems.length - cleanCount
  const savedLooksCount = outfits.filter((o) => o.is_saved).length
  const activeWishlistCount = wishlistItems.filter(
    (w) => !w.converted_wardrobe_item_id
  ).length

  const weather = stylistData?.weather ?? null
  const fetchedTimeLabel = weather?.fetched_at
    ? new Date(weather.fetched_at).toLocaleTimeString('pt-BR', {
        hour: '2-digit',
        minute: '2-digit',
      })
    : null

  const buildLookPieces = (look: DailyTrioLook): EditorialOutfitPiece[] =>
    look.items.map((li) => ({
      id: `${look.id}-${li.wardrobe_item_id}`,
      slot: li.slot,
      displayLabel: li.display_label,
      slotSource: 'wardrobe',
      imageUrl: li.image_path ? wardrobeSignedUrls[li.image_path] ?? null : null,
      dominantHex: li.dominant_hex ?? undefined,
    }))

  const handleQuickTryOn = (e: React.FormEvent) => {
    e.preventDefault()
    const params = new URLSearchParams()
    if (tryOnUrl.trim()) params.set('url', tryOnUrl.trim())
    if (autoCompleteWardrobe) params.set('auto', '1')
    navigate(`/try-on${params.toString() ? `?${params.toString()}` : ''}`)
  }

  const handleCustomizeLook = (look: DailyTrioLook) => {
    const params = new URLSearchParams()
    params.set('occasion', look.occasion)
    for (const item of look.items) {
      params.set(item.slot, item.wardrobe_item_id)
    }
    navigate(`/builder?${params.toString()}`)
  }

  const handleOpenLook = async (look: DailyTrioLook) => {
    setOpeningLookId(look.id)
    try {
      const saved = await saveQuickOutfitCombo({
        mannequinId: targetMannequin?.id ?? null,
        mannequinVersion: activeVersion,
        title: `${look.occasion} Trio Look`,
        occasion: look.occasion,
        reasonLine: look.reason_line,
        sourceType: 'daily_trio',
        slots: look.items.map((li) => ({
          slot: li.slot,
          slot_source: 'wardrobe',
          display_label: li.display_label,
          name: li.name,
          wardrobe_item_id: li.wardrobe_item_id,
          dominant_hex: li.dominant_hex,
          storage_path: li.image_path,
        })),
      })
      navigate(`/outfit/${saved.id}`)
    } finally {
      setOpeningLookId(null)
    }
  }

  return (
    <div className="space-y-10">
      {/* Phase 2 Onboarding Setup Prompt Banner (shown until Mannequin v1 is approved) */}
      {!onboardingCompleted && (
        <section className="flex flex-col justify-between gap-4 rounded-[12px] border border-hairline bg-surface p-5 sm:flex-row sm:items-center">
          <div className="flex items-start gap-3.5">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-sage-tint text-sage">
              <UserCheck className="h-5 w-5 stroke-[1.6]" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-sm font-semibold text-ink">
                  Create Your Identity-Locked Mannequin (v1)
                </h2>
                <Badge variant="verified">5 Reference Photos · LGPD Private</Badge>
              </div>
              <p className="mt-0.5 text-[13.5px] text-secondary">
                Upload your 5 reference angles and set your BR sizing presets to unlock personal virtual try-ons.
              </p>
            </div>
          </div>

          <Button
            variant="primary"
            size="md"
            onClick={() => navigate('/onboarding/photos')}
            className="shrink-0"
          >
            <span>Start Mannequin Setup</span>
            <ArrowRight className="h-4 w-4 stroke-[1.6]" />
          </Button>
        </section>
      )}

      {/* Hero: Try On Anything From The Web */}
      <section className="rounded-[12px] border border-hairline bg-surface p-6 sm:p-8">
        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
          <div className="max-w-2xl">
            <p className="text-[11px] font-semibold tracking-[0.12em] text-caption uppercase">
              ATELIER STUDIO · {profile?.weather_city || 'Curitiba, Brazil'}
            </p>
            <h1 className="font-editorial mt-1.5 text-[34px] leading-[1.12] text-ink sm:text-[44px]">
              Try on anything from the web, paired with your real closet.
            </h1>
          </div>

          <button
            type="button"
            onClick={() => navigate('/try-on?mode=multi')}
            className="inline-flex items-center gap-1.5 self-start text-[13px] font-medium text-secondary transition-studio hover:text-ink lg:self-auto"
          >
            <span>Build multi-URL outfit</span>
            <ArrowRight className="h-3.5 w-3.5 stroke-[1.6]" />
          </button>
        </div>

        <form onSubmit={handleQuickTryOn} className="mt-6 space-y-3">
          <div className="flex flex-col gap-3 sm:flex-row">
            <input
              type="url"
              value={tryOnUrl}
              onChange={(e) => setTryOnUrl(e.target.value)}
              placeholder="Paste a Renner, C&A, Zara, or any online store product URL..."
              className="h-11 flex-1 rounded-[8px] border border-hairline bg-canvas px-4 text-sm text-ink placeholder:text-caption transition-studio"
            />
            <Button type="submit" variant="ai" size="lg" className="shrink-0">
              <Sparkles className="h-4 w-4 stroke-[1.75]" />
              <span>Virtual Try-On</span>
            </Button>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1 text-xs text-secondary">
            <label className="inline-flex cursor-pointer items-center gap-2 select-none">
              <input
                type="checkbox"
                checked={autoCompleteWardrobe}
                onChange={(e) => setAutoCompleteWardrobe(e.target.checked)}
                className="h-4 w-4 rounded accent-[#9B7B56]"
              />
              <span>Auto-complete remaining slots from my clean wardrobe</span>
            </label>

            <span className="text-caption">
              Store URL items stay on your Wishlist shelf until marked &ldquo;I bought it&rdquo;.
            </span>
          </div>
        </form>
      </section>

      {/* Styled For Today — Live Curitiba Weather & 3-Card Trio Engine */}
      <section className="space-y-5">
        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2.5">
              <h2 className="font-editorial text-[28px] leading-tight text-ink sm:text-[34px]">
                Styled For Today
              </h2>

              {weather ? (
                <span className="tabular-nums inline-flex items-center gap-1.5 rounded-full border border-hairline bg-surface px-3 py-1 text-xs font-medium text-secondary">
                  {weather.needs_rain_gear ? (
                    <CloudRain className="h-3.5 w-3.5 stroke-[1.5] text-ink" />
                  ) : (
                    <Sun className="h-3.5 w-3.5 stroke-[1.5] text-ink" />
                  )}
                  <span>
                    {weather.city.split(',')[0]} ·{' '}
                    {formatTemperature(weather.current_temp_c, tempUnit)} (
                    {formatTemperature(weather.min_temp_c, tempUnit)}–
                    {formatTemperature(weather.max_temp_c, tempUnit)} swing) ·{' '}
                    {weather.max_rain_prob}% rain
                  </span>
                  {fetchedTimeLabel && (
                    <span className="text-caption">· Updated {fetchedTimeLabel}</span>
                  )}
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 rounded-full border border-hairline bg-surface px-3 py-1 text-xs text-caption">
                  <Loader2 className="h-3 w-3 animate-spin" />
                  <span>Loading Curitiba hourly forecast...</span>
                </span>
              )}

              {isOfflineOrStale && (
                <Badge variant="neutral">
                  <WifiOff className="h-3 w-3 stroke-[1.6]" />
                  <span>Offline / Cached Forecast</span>
                </Badge>
              )}
            </div>

            {/* Occasion Switcher Tabs from User's Weekly Schedule */}
            <div className="flex flex-wrap items-center gap-1.5">
              {schedulePlaces.map((place) => {
                const active = activeOccasion === place.label
                return (
                  <button
                    key={place.id}
                    type="button"
                    onClick={() => setSelectedOccasion(place.label)}
                    className={`h-8 rounded-full border px-3 text-xs font-medium transition-studio ${
                      active
                        ? 'border-ink bg-ink text-on-ink'
                        : 'border-hairline bg-surface text-secondary hover:bg-studio-well/60 hover:text-ink'
                    }`}
                  >
                    {place.label}
                  </button>
                )
              })}
            </div>
          </div>

          <Button
            variant="ai"
            size="sm"
            disabled={isFetchingStylist}
            onClick={() => setSeed((prev) => prev + 1)}
          >
            <RefreshCw
              className={`h-3.5 w-3.5 stroke-[1.75] ${
                isFetchingStylist ? 'animate-spin' : ''
              }`}
            />
            <span>Refresh 3 Looks</span>
          </Button>
        </div>

        {/* Non-Happy-Path Banner 1: Laundry / Drying Exclusions */}
        {stylistData && stylistData.exclusions.length > 0 && (
          <div className="flex flex-col justify-between gap-2 rounded-[10px] border border-hairline bg-surface px-4 py-3 text-xs sm:flex-row sm:items-center">
            <div className="flex flex-wrap items-center gap-2 text-secondary">
              <span className="font-semibold text-ink">Laundry / Drying Excluded:</span>
              <span>
                {stylistData.exclusions
                  .slice(0, 3)
                  .map((ex) => ex.note)
                  .join(' · ')}
                {stylistData.exclusions.length > 3
                  ? ` (+${stylistData.exclusions.length - 3} more)`
                  : ''}
              </span>
            </div>
            <button
              type="button"
              onClick={() => navigate('/wardrobe')}
              className="shrink-0 font-semibold text-ink underline decoration-hairline underline-offset-2 hover:decoration-ink"
            >
              Manage Laundry →
            </button>
          </div>
        )}

        {/* Non-Happy-Path Banner 2: Honest Weather Compromise */}
        {stylistData?.compromise_banner && (
          <div className="flex items-start gap-2.5 rounded-[10px] border border-bronze/35 bg-bronze-tint px-4 py-3 text-xs text-ink">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 stroke-[1.75]" />
            <div>
              <strong>Honest Weather Note:</strong> {stylistData.compromise_banner}
            </div>
          </div>
        )}

        {/* 3-Card Trio Grid OR Editorial Empty State */}
        {isLoadingStylist && !stylistData ? (
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2 xl:grid-cols-3">
            {[1, 2, 3].map((n) => (
              <div
                key={n}
                className="flex h-[490px] animate-pulse items-center justify-center rounded-[12px] border border-hairline bg-surface"
              >
                <span className="text-xs font-medium tracking-[0.08em] text-caption uppercase">
                  Composing Look {n}...
                </span>
              </div>
            ))}
          </div>
        ) : !stylistData || stylistData.looks.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-[12px] border border-dashed border-hairline bg-surface px-6 py-14 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-studio-well text-secondary">
              <Shirt className="h-5 w-5 stroke-[1.5]" />
            </div>
            <h3 className="font-editorial mt-4 text-[28px] leading-tight text-ink">
              Add Clean Wardrobe Staples to Unlock Daily Trios
            </h3>
            <p className="mt-1.5 max-w-md text-sm text-secondary">
              Once you have clean tops, bottoms, and shoes in your Digital Wardrobe, ATELIER automatically composes 3 Curitiba-calibrated looks for every weekly occasion.
            </p>
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              <Button
                variant="primary"
                size="md"
                onClick={() => navigate('/wardrobe/new')}
              >
                <Plus className="h-4 w-4 stroke-[1.75]" />
                <span>Add Clothing Item</span>
              </Button>
              <Button
                variant="ai"
                size="md"
                onClick={() => navigate('/try-on')}
              >
                <Sparkles className="h-4 w-4 stroke-[1.75]" />
                <span>Try On Store URL</span>
              </Button>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2 xl:grid-cols-3">
            {stylistData.looks.map((look) => (
              <EditorialOutfitCard
                key={look.id}
                ownerName={ownerName}
                gender={activeGender}
                mannequinImageUrl={activeMannequinUrl}
                mannequinVersion={activeVersion}
                occasion={look.occasion}
                reasonLine={look.reason_line}
                pieces={buildLookPieces(look)}
                qaStatus={openingLookId === look.id ? 'pending' : 'verified'}
                variant="compact"
                showFooterActions
                onOpen={() => void handleOpenLook(look)}
                onCustomize={() => handleCustomizeLook(look)}
                onDownload={() => setShareLook(look)}
                onShare={() => setShareLook(look)}
              />
            ))}
          </div>
        )}
      </section>

      {/* Wardrobe Snapshot & Quick Action Strip */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <button
          type="button"
          onClick={() => navigate('/builder')}
          className="flex items-center justify-between rounded-[12px] border border-hairline bg-surface p-4 text-left transition-studio hover:bg-studio-well/50"
        >
          <div>
            <p className="text-xs font-semibold tracking-[0.08em] text-caption uppercase">
              Studio Board
            </p>
            <p className="mt-0.5 text-sm font-semibold text-ink">Outfit Builder</p>
          </div>
          <Layers className="h-5 w-5 stroke-[1.5] text-secondary" />
        </button>

        <button
          type="button"
          onClick={() => navigate('/wardrobe')}
          className="flex items-center justify-between rounded-[12px] border border-hairline bg-surface p-4 text-left transition-studio hover:bg-studio-well/50"
        >
          <div>
            <p className="text-xs font-semibold tracking-[0.08em] text-caption uppercase">
              Owned Closet
            </p>
            <p className="tabular-nums mt-0.5 text-sm font-semibold text-ink">
              {cleanCount} Clean{careCount > 0 ? ` · ${careCount} Care` : ''}
            </p>
          </div>
          <Shirt className="h-5 w-5 stroke-[1.5] text-secondary" />
        </button>

        <button
          type="button"
          onClick={() => navigate('/lookbook')}
          className="flex items-center justify-between rounded-[12px] border border-hairline bg-surface p-4 text-left transition-studio hover:bg-studio-well/50"
        >
          <div>
            <p className="text-xs font-semibold tracking-[0.08em] text-caption uppercase">
              Archive &amp; Wishlist
            </p>
            <p className="tabular-nums mt-0.5 text-sm font-semibold text-ink">
              {savedLooksCount} Looks · {activeWishlistCount} Wishlist
            </p>
          </div>
          <BookOpen className="h-5 w-5 stroke-[1.5] text-secondary" />
        </button>

        <button
          type="button"
          onClick={() => navigate('/settings')}
          className="flex items-center justify-between rounded-[12px] border border-hairline bg-surface p-4 text-left transition-studio hover:bg-studio-well/50"
        >
          <div>
            <p className="text-xs font-semibold tracking-[0.08em] text-caption uppercase">
              Identity &amp; Backup
            </p>
            <p className="mt-0.5 text-sm font-semibold text-ink">
              Mannequin v{activeVersion} &amp; Settings
            </p>
          </div>
          <UserCheck className="h-5 w-5 stroke-[1.5] text-secondary" />
        </button>
      </section>

      {/* Direct PNG Share / Download Modal for Daily Trio Cards */}
      {shareLook && (
        <ShareOutfitModal
          open={Boolean(shareLook)}
          onClose={() => setShareLook(null)}
          exportInput={{
            ownerName,
            mannequinImageUrl: activeMannequinUrl,
            mannequinVersion: activeVersion,
            occasion: shareLook.occasion,
            reasonLine: shareLook.reason_line,
            pieces: buildLookPieces(shareLook),
          }}
        />
      )}
    </div>
  )
}
