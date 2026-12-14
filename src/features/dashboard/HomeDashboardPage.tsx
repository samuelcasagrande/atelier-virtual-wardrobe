import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  ArrowRight,
  CloudRain,
  Layers,
  Plus,
  RefreshCw,
  Sparkles,
  UserCheck,
} from 'lucide-react'
import { useAuth } from '@/contexts/AuthContext'
import { useMannequinStudio } from '@/hooks/useMannequinStudio'
import { usePrivateSignedUrls } from '@/hooks/usePrivateSignedUrls'
import {
  EditorialOutfitCard,
  type EditorialOutfitPiece,
} from '@/components/outfit/EditorialOutfitCard'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { extractFirstName } from '@/lib/formatters'

const SAMPLE_TRIO: Array<{
  id: string
  occasion: string
  reasonLine: string
  pieces: EditorialOutfitPiece[]
}> = [
  {
    id: 'trio-1',
    occasion: 'Home Office',
    reasonLine: 'Layered for 19°C morning & 65% afternoon rain in Curitiba',
    pieces: [
      {
        id: 'p1',
        slot: 'outerwear',
        displayLabel: 'OLIVE OVERSHIRT',
        slotSource: 'wardrobe',
        dominantHex: '#5D6658',
      },
      {
        id: 'p2',
        slot: 'tops',
        displayLabel: 'HEAVY COTTON TEE',
        slotSource: 'wardrobe',
        dominantHex: '#EDEAE3',
      },
      {
        id: 'p3',
        slot: 'bottoms',
        displayLabel: 'STRAIGHT SELVEDGE JEANS',
        slotSource: 'wardrobe',
        dominantHex: '#2B3544',
      },
      {
        id: 'p4',
        slot: 'shoes',
        displayLabel: 'SUEDE DERBY SHOES',
        slotSource: 'wardrobe',
        dominantHex: '#4A3B31',
      },
    ],
  },
  {
    id: 'trio-2',
    occasion: 'School Run',
    reasonLine: 'Wind-blocking outer shell + rain-safe leather sole',
    pieces: [
      {
        id: 'p5',
        slot: 'outerwear',
        displayLabel: 'BOMBER JACKET',
        slotSource: 'wardrobe',
        dominantHex: '#3A3A38',
      },
      {
        id: 'p6',
        slot: 'tops',
        displayLabel: 'OXFORD BUTTON-DOWN',
        slotSource: 'wardrobe',
        dominantHex: '#DCE3EA',
      },
      {
        id: 'p7',
        slot: 'bottoms',
        displayLabel: 'PLEATED CHINO TROUSERS',
        slotSource: 'wardrobe',
        dominantHex: '#C2B59F',
      },
      {
        id: 'p8',
        slot: 'shoes',
        displayLabel: 'LEATHER SLIP-ON SHOES',
        slotSource: 'wardrobe',
        dominantHex: '#232220',
      },
    ],
  },
  {
    id: 'trio-3',
    occasion: 'Try-On Pairing',
    reasonLine: 'Store URL merino knit paired with 3 owned wardrobe staples',
    pieces: [
      {
        id: 'p9',
        slot: 'outerwear',
        displayLabel: 'WOOL CHORE COAT',
        slotSource: 'wardrobe',
        dominantHex: '#49453F',
      },
      {
        id: 'p10',
        slot: 'tops',
        displayLabel: 'MERINO CREWNECK KNIT',
        slotSource: 'url',
        dominantHex: '#8C6E54',
        storeName: 'Renner',
        pixPrice: 179.9,
      },
      {
        id: 'p11',
        slot: 'bottoms',
        displayLabel: 'CHARCOAL WOOL TROUSERS',
        slotSource: 'wardrobe',
        dominantHex: '#333436',
      },
      {
        id: 'p12',
        slot: 'shoes',
        displayLabel: 'MINIMAL LEATHER LOAFERS',
        slotSource: 'wardrobe',
        dominantHex: '#282320',
      },
    ],
  },
]

export function HomeDashboardPage() {
  const { user, profile } = useAuth()
  const { activeMannequin, urlNonce } = useMannequinStudio()
  const { data: mannequinSignedUrls = {} } = usePrivateSignedUrls(
    'mannequin-renders',
    [activeMannequin?.render_front_path],
    urlNonce
  )
  const navigate = useNavigate()
  const [tryOnUrl, setTryOnUrl] = useState('')
  const [autoCompleteWardrobe, setAutoCompleteWardrobe] = useState(true)

  const ownerName = extractFirstName(
    profile?.display_name ||
      (user?.user_metadata?.given_name as string | undefined) ||
      (user?.user_metadata?.full_name as string | undefined) ||
      user?.email ||
      'SAMUEL'
  )

  const activeGender = profile?.gender === 'female' ? 'female' : 'male'
  const activeVersion = activeMannequin?.version ?? 1
  const activeMannequinUrl = activeMannequin?.render_front_path
    ? mannequinSignedUrls[activeMannequin.render_front_path] ?? null
    : null
  const onboardingCompleted = Boolean(profile?.onboarding_completed)

  const handleQuickTryOn = (e: React.FormEvent) => {
    e.preventDefault()
    const params = new URLSearchParams()
    if (tryOnUrl.trim()) params.set('url', tryOnUrl.trim())
    if (autoCompleteWardrobe) params.set('auto', '1')
    navigate(`/try-on${params.toString() ? `?${params.toString()}` : ''}`)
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

      {/* Styled For Today — Signature 3-Card Editorial Trio Preview */}
      <section className="space-y-5">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <h2 className="font-editorial text-[28px] leading-tight text-ink sm:text-[34px]">
                Styled For Today
              </h2>
              <span className="tabular-nums inline-flex items-center gap-1.5 rounded-full border border-hairline bg-surface px-3 py-1 text-xs font-medium text-secondary">
                <CloudRain className="h-3.5 w-3.5 stroke-[1.5] text-ink" />
                <span>Curitiba · 19°C (14°–22° swing) · 65% rain</span>
              </span>
            </div>
            <p className="mt-1 text-sm text-secondary">
              Signature two-column Editorial Outfit Cards preserving uncropped full-body proportions and hairline flat-lay breakdowns.
            </p>
          </div>

          <Button
            variant="ai"
            size="sm"
            onClick={() => navigate('/try-on')}
          >
            <RefreshCw className="h-3.5 w-3.5 stroke-[1.75]" />
            <span>Refresh 3 Looks</span>
          </Button>
        </div>

        <div className="grid grid-cols-1 gap-6 md:grid-cols-2 xl:grid-cols-3">
          {SAMPLE_TRIO.map((look) => (
            <EditorialOutfitCard
              key={look.id}
              ownerName={ownerName}
              gender={activeGender}
              mannequinImageUrl={activeMannequinUrl}
              mannequinVersion={activeVersion}
              occasion={look.occasion}
              reasonLine={look.reasonLine}
              pieces={look.pieces}
              qaStatus="verified"
              variant="compact"
              showFooterActions
              onOpen={() => navigate(`/outfit/${look.id}`)}
              onCustomize={() => navigate('/builder')}
            />
          ))}
        </div>
      </section>

      {/* Quick Action Strip */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <button
          type="button"
          onClick={() => navigate('/builder')}
          className="flex items-center justify-between rounded-[12px] border border-hairline bg-surface p-4 text-left transition-studio hover:bg-studio-well/50"
        >
          <div>
            <p className="text-xs font-semibold tracking-[0.08em] text-caption uppercase">
              Studio Board
            </p>
            <p className="mt-0.5 text-sm font-semibold text-ink">Open Outfit Builder</p>
          </div>
          <Layers className="h-5 w-5 stroke-[1.5] text-secondary" />
        </button>

        <button
          type="button"
          onClick={() => navigate('/wardrobe/new')}
          className="flex items-center justify-between rounded-[12px] border border-hairline bg-surface p-4 text-left transition-studio hover:bg-studio-well/50"
        >
          <div>
            <p className="text-xs font-semibold tracking-[0.08em] text-caption uppercase">
              Digital Closet
            </p>
            <p className="mt-0.5 text-sm font-semibold text-ink">Add Clothing Item</p>
          </div>
          <Plus className="h-5 w-5 stroke-[1.5] text-secondary" />
        </button>

        <button
          type="button"
          onClick={() => navigate('/settings')}
          className="flex items-center justify-between rounded-[12px] border border-hairline bg-surface p-4 text-left transition-studio hover:bg-studio-well/50"
        >
          <div>
            <p className="text-xs font-semibold tracking-[0.08em] text-caption uppercase">
              Identity & Theme
            </p>
            <p className="mt-0.5 text-sm font-semibold text-ink">Mannequin & BR Sizing</p>
          </div>
          <UserCheck className="h-5 w-5 stroke-[1.5] text-secondary" />
        </button>
      </section>
    </div>
  )
}
