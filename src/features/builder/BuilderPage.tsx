import { useEffect, useMemo, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import {
  AlertCircle,
  Bookmark,
  Check,
  GripVertical,
  Loader2,
  Plus,
  Search,
  Share2,
  Sparkles,
  Wand2,
  X,
} from 'lucide-react'
import { useAuth } from '@/contexts/AuthContext'
import { useMannequinStudio } from '@/hooks/useMannequinStudio'
import { usePrivateSignedUrls } from '@/hooks/usePrivateSignedUrls'
import { useWardrobe } from '@/hooks/useWardrobe'
import {
  useOutfitsAndWishlist,
  type TryOnSlotPayload,
} from '@/hooks/useOutfitsAndWishlist'
import {
  EditorialOutfitCard,
  type EditorialOutfitPiece,
} from '@/components/outfit/EditorialOutfitCard'
import { StudioGarmentSvg } from '@/components/outfit/StudioGarmentSvg'
import { ShareOutfitModal } from '@/components/outfit/ShareOutfitModal'
import { Button } from '@/components/ui/Button'
import { extractFirstName } from '@/lib/formatters'
import type {
  GarmentCategory,
  GenderPreset,
  OutfitQaStatus,
  WardrobeItemRow,
} from '@/types/database'

const SLOT_DEFINITIONS: Array<{ key: GarmentCategory; label: string }> = [
  { key: 'outerwear', label: 'Outerwear' },
  { key: 'tops', label: 'Tops' },
  { key: 'bottoms', label: 'Bottoms' },
  { key: 'shoes', label: 'Shoes' },
  { key: 'accessories', label: 'Accessories' },
]

const WEATHER_CHIPS = [
  { id: 'hot', label: 'Hot (25°C+)' },
  { id: 'mild', label: 'Mild (17–24°C)' },
  { id: 'cool', label: 'Cool (<17°C)' },
  { id: 'rain', label: 'Rainy Curitiba' },
] as const

const OCCASION_CHIPS = [
  'Home Office',
  'School Run',
  'Smart Casual',
  'Saturday Church',
  'Family Outing',
  'Evening Dinner',
] as const

export function BuilderPage() {
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  const { user, profile } = useAuth()
  const { activeMannequin, workingMannequin, urlNonce: manNonce } = useMannequinStudio()
  const { items: wardrobeItems, signedUrlMap: wardrobeSignedUrls } = useWardrobe()
  const {
    generateVirtualTryOn,
    isGeneratingTryOn,
    saveQuickOutfitCombo,
    isSavingQuickCombo,
  } = useOutfitsAndWishlist()

  const [builderMode, setBuilderMode] = useState<'manual' | 'auto'>('manual')
  const [pickerCategory, setPickerCategory] = useState<'all' | GarmentCategory>('all')
  const [searchQuery, setSearchQuery] = useState('')
  const [cleanOnly, setCleanOnly] = useState(true)
  const [weatherFocus, setWeatherFocus] = useState<string>('mild')
  const [occasionFocus, setOccasionFocus] = useState<string>(
    () => searchParams.get('occasion') || 'Smart Casual'
  )

  const [slottedIds, setSlottedIds] = useState<Partial<Record<GarmentCategory, string>>>({})
  const [dragOverSlot, setDragOverSlot] = useState<GarmentCategory | null>(null)
  const [hydratedParams, setHydratedParams] = useState(false)

  const [renderedOutfitId, setRenderedOutfitId] = useState<string | null>(null)
  const [renderedImageUrl, setRenderedImageUrl] = useState<string | null>(null)
  const [renderedQaStatus, setRenderedQaStatus] = useState<OutfitQaStatus>('verified')
  const [statusMessage, setStatusMessage] = useState<string | null>(null)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [shareOpen, setShareOpen] = useState(false)

  const targetMannequin = activeMannequin ?? workingMannequin
  const { data: manSignedUrls = {} } = usePrivateSignedUrls(
    'mannequin-renders',
    [targetMannequin?.render_front_path],
    manNonce
  )
  const baseMannequinUrl = targetMannequin?.render_front_path
    ? manSignedUrls[targetMannequin.render_front_path] ?? null
    : null

  const ownerName = extractFirstName(
    profile?.display_name ||
      (user?.user_metadata?.given_name as string | undefined) ||
      user?.email ||
      'SAMUEL'
  )
  const gender: GenderPreset = profile?.gender === 'female' ? 'female' : 'male'
  const activeVersion = targetMannequin?.version ?? 1

  // Hydrate tray from URL query params (when arriving from Home Trio "Customize")
  useEffect(() => {
    if (hydratedParams || wardrobeItems.length === 0) return
    const next: Partial<Record<GarmentCategory, string>> = {}
    let foundAny = false
    for (const { key } of SLOT_DEFINITIONS) {
      const id = searchParams.get(key)
      if (id && wardrobeItems.some((w) => w.id === id)) {
        next[key] = id
        foundAny = true
      }
    }
    if (foundAny) {
      setSlottedIds(next)
    }
    setHydratedParams(true)
  }, [hydratedParams, searchParams, wardrobeItems])

  const selectedIdSet = useMemo(
    () => new Set(Object.values(slottedIds).filter((v): v is string => Boolean(v))),
    [slottedIds]
  )

  const filteredPickerItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    return wardrobeItems.filter((item) => {
      if (cleanOnly && (item.laundry_status ?? 'clean') !== 'clean') return false
      if (pickerCategory !== 'all' && item.category !== pickerCategory) return false
      if (q) {
        const hay = [item.name, item.brand, item.color_name, item.subcategory]
          .filter(Boolean)
          .join(' ')
          .toLowerCase()
        if (!hay.includes(q)) return false
      }
      return true
    })
  }, [wardrobeItems, cleanOnly, pickerCategory, searchQuery])

  const slottedItems = useMemo(() => {
    return SLOT_DEFINITIONS.map(({ key }) => {
      const id = slottedIds[key]
      const item = id ? wardrobeItems.find((w) => w.id === id) ?? null : null
      return { slot: key, item }
    }).filter((entry): entry is { slot: GarmentCategory; item: WardrobeItemRow } =>
      Boolean(entry.item)
    )
  }, [slottedIds, wardrobeItems])

  const cardPieces: EditorialOutfitPiece[] = useMemo(
    () =>
      slottedItems.map(({ slot, item }) => {
        const path = item.flatlay_image_path || item.original_image_path
        return {
          id: item.id,
          slot,
          displayLabel: (item.subcategory || item.name).toUpperCase(),
          slotSource: 'wardrobe',
          imageUrl: path ? wardrobeSignedUrls[path] ?? null : null,
          dominantHex: item.dominant_hex ?? undefined,
        }
      }),
    [slottedItems, wardrobeSignedUrls]
  )

  const assignItemToSlot = (item: WardrobeItemRow, targetSlot?: GarmentCategory) => {
    const slot = targetSlot ?? item.category
    setSlottedIds((prev) => ({ ...prev, [slot]: item.id }))
    setRenderedOutfitId(null)
    setRenderedImageUrl(null)
    setStatusMessage(null)
  }

  const clearSlot = (slot: GarmentCategory) => {
    setSlottedIds((prev) => {
      const next = { ...prev }
      delete next[slot]
      return next
    })
    setRenderedOutfitId(null)
    setRenderedImageUrl(null)
  }

  const handleAutoStyle = () => {
    setBuilderMode('auto')
    setErrorMessage(null)
    setStatusMessage(null)
    setRenderedOutfitId(null)
    setRenderedImageUrl(null)

    const cleanPool = wardrobeItems.filter(
      (i) => (i.laundry_status ?? 'clean') === 'clean'
    )
    const pool = cleanPool.length > 0 ? cleanPool : wardrobeItems
    if (pool.length === 0) {
      setErrorMessage('Add clothing items to your Digital Wardrobe first to use Auto-Style.')
      return
    }

    const occasionToken = occasionFocus.toLowerCase().replace(/\s+/g, '_')
    const score = (item: WardrobeItemRow): number => {
      let s = Math.random() * 2 // light variety when re-clicking Auto-Style
      if ((item.weather_tags ?? []).includes(weatherFocus)) s += 8
      if ((item.occasion_tags ?? []).some((t) => t.toLowerCase() === occasionToken)) {
        s += 6
      }
      if (item.flatlay_image_path) s += 2
      return s
    }

    const pickBest = (cat: GarmentCategory): string | undefined => {
      const candidates = pool
        .filter((i) => i.category === cat)
        .sort((a, b) => score(b) - score(a))
      return candidates[0]?.id
    }

    const next: Partial<Record<GarmentCategory, string>> = {}
    if (weatherFocus === 'cool' || weatherFocus === 'rain') {
      const outer = pickBest('outerwear')
      if (outer) next.outerwear = outer
    }
    const top = pickBest('tops')
    if (top) next.tops = top
    const bottom = pickBest('bottoms')
    if (bottom) next.bottoms = bottom
    const shoe = pickBest('shoes')
    if (shoe) next.shoes = shoe
    const acc = pickBest('accessories')
    if (acc && occasionFocus !== 'Home Office') next.accessories = acc

    setSlottedIds(next)
    setStatusMessage(`Auto-Styled for ${occasionFocus} (${weatherFocus}). Drag or click any piece to swap.`)
  }

  const buildTryOnSlots = (): TryOnSlotPayload[] =>
    slottedItems.map(({ slot, item }) => ({
      slot,
      slot_source: 'wardrobe',
      display_label: (item.subcategory || item.name).toUpperCase(),
      name: item.name,
      wardrobe_item_id: item.id,
      color_name: item.color_name,
      dominant_hex: item.dominant_hex,
      storage_path: item.flatlay_image_path || item.original_image_path,
      brand: item.brand,
    }))

  const handleSaveComboZeroCredits = async () => {
    if (slottedItems.length === 0) {
      setErrorMessage('Select at least 1 garment into the 5-slot tray before saving.')
      return
    }
    setErrorMessage(null)
    try {
      const saved = await saveQuickOutfitCombo({
        mannequinId: targetMannequin?.id ?? null,
        mannequinVersion: activeVersion,
        title: `${occasionFocus} Studio Look`,
        occasion: occasionFocus,
        reasonLine: `Built in Studio (${weatherFocus} weather · ${slottedItems.length} owned pieces)`,
        sourceType: 'builder',
        slots: buildTryOnSlots(),
      })
      setRenderedOutfitId(saved.id)
      setStatusMessage('Saved look combo to Personal Lookbook ($0 AI credits used).')
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Could not save outfit combo.')
    }
  }

  const handleRenderOnMannequin = async () => {
    if (slottedItems.length === 0) {
      setErrorMessage('Select at least 1 garment into the 5-slot tray before rendering.')
      return
    }
    if (!targetMannequin?.render_front_path) {
      setErrorMessage('Approve your Mannequin v1 first before rendering AI try-ons.')
      return
    }
    setErrorMessage(null)
    setStatusMessage(null)

    try {
      const res = await generateVirtualTryOn({
        slots: buildTryOnSlots(),
        title: `${occasionFocus} Studio Look`,
        occasion: occasionFocus,
        reason_line: `Built in Studio (${weatherFocus} · ${slottedItems.length} owned pieces)`,
        source_type: 'builder',
      })

      if (res.status === 'manual_bridge') {
        setStatusMessage(
          res.reason ||
            'AI provider is in manual_bridge mode. Use Save Combo ($0) or test on /try-on.'
        )
        return
      }

      if (res.outfit) {
        setRenderedOutfitId(res.outfit.id)
        setRenderedImageUrl(res.signed_url ?? null)
        setRenderedQaStatus(res.qa_status ?? 'verified')
        setStatusMessage('Look rendered on your mannequin and verified!')
      }
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Could not render builder look.'
      )
    }
  }

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <header className="flex flex-col justify-between gap-4 border-b border-hairline pb-5 sm:flex-row sm:items-end">
        <div>
          <p className="text-[11px] font-semibold tracking-[0.12em] text-caption uppercase">
            Styling Board · Click or Drag-to-Swap
          </p>
          <h1 className="font-editorial mt-1 text-[34px] leading-tight text-ink sm:text-[42px]">
            Outfit Builder Studio
          </h1>
        </div>

        {/* Manual | Auto-Style Segmented Mode Toggle */}
        <div className="inline-flex self-start rounded-[8px] border border-hairline bg-surface p-1 text-xs font-semibold sm:self-auto">
          <button
            type="button"
            onClick={() => setBuilderMode('manual')}
            className={`h-8 rounded-[6px] px-3.5 transition-studio ${
              builderMode === 'manual'
                ? 'bg-ink text-on-ink'
                : 'text-secondary hover:text-ink'
            }`}
          >
            Manual Board
          </button>
          <button
            type="button"
            onClick={handleAutoStyle}
            className={`inline-flex h-8 items-center gap-1.5 rounded-[6px] px-3.5 transition-studio ${
              builderMode === 'auto'
                ? 'bg-bronze text-on-bronze'
                : 'text-secondary hover:text-ink'
            }`}
          >
            <Wand2 className="h-3.5 w-3.5 stroke-[1.75]" />
            <span>Auto-Style</span>
          </button>
        </div>
      </header>

      {errorMessage && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-[10px] border border-drift/30 bg-drift-tint p-4 text-sm text-drift"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 stroke-[1.75]" />
          <span>{errorMessage}</span>
        </div>
      )}

      {statusMessage && (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-2 rounded-[10px] border border-sage/30 bg-sage-tint px-4 py-3 text-xs font-medium text-ink"
        >
          <span>{statusMessage}</span>
          {renderedOutfitId && (
            <button
              type="button"
              onClick={() => navigate(`/outfit/${renderedOutfitId}`)}
              className="font-semibold underline"
            >
              Inspect Outfit Detail →
            </button>
          )}
        </div>
      )}

      {/* Main 2-Column Studio */}
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[44%_56%]">
        {/* LEFT 44%: Digital Wardrobe Picker */}
        <section className="space-y-4 rounded-[12px] border border-hairline bg-surface p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-xs font-bold tracking-[0.08em] text-caption uppercase">
              Digital Wardrobe Picker
            </h2>
            <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs text-secondary select-none">
              <input
                type="checkbox"
                checked={cleanOnly}
                onChange={(e) => setCleanOnly(e.target.checked)}
                className="h-3.5 w-3.5 accent-[#3D6B59]"
              />
              <span>Clean only</span>
            </label>
          </div>

          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 stroke-[1.5] text-icon-muted" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search owned garments..."
              className="h-9 w-full rounded-[8px] border border-hairline bg-canvas pr-3 pl-8 text-xs text-ink placeholder:text-caption"
            />
          </div>

          <div className="flex flex-wrap gap-1.5">
            {([{ key: 'all', label: 'All' }, ...SLOT_DEFINITIONS] as const).map(
              (tab) => {
                const active = pickerCategory === tab.key
                return (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => setPickerCategory(tab.key)}
                    className={`h-7 rounded-full border px-2.5 text-[11px] font-medium transition-studio ${
                      active
                        ? 'border-ink bg-ink text-on-ink'
                        : 'border-hairline bg-canvas text-secondary hover:text-ink'
                    }`}
                  >
                    {tab.label}
                  </button>
                )
              }
            )}
          </div>

          {filteredPickerItems.length === 0 ? (
            <div className="rounded-[10px] border border-dashed border-hairline bg-canvas/60 px-4 py-10 text-center">
              <p className="text-xs text-secondary">
                No garments match this filter.
              </p>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => navigate('/wardrobe/new')}
                className="mt-3"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Add Item</span>
              </Button>
            </div>
          ) : (
            <div className="grid max-h-[640px] grid-cols-2 gap-3 overflow-y-auto pr-1">
              {filteredPickerItems.map((item) => {
                const isSelected = selectedIdSet.has(item.id)
                const path = item.flatlay_image_path || item.original_image_path
                const imgUrl = path ? wardrobeSignedUrls[path] ?? null : null

                return (
                  <div
                    key={item.id}
                    draggable
                    onDragStart={(e) => {
                      e.dataTransfer.setData(
                        'application/json',
                        JSON.stringify({ id: item.id, category: item.category })
                      )
                      e.dataTransfer.effectAllowed = 'copyMove'
                    }}
                    onClick={() => assignItemToSlot(item)}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault()
                        assignItemToSlot(item)
                      }
                    }}
                    className={`group relative flex flex-col overflow-hidden rounded-[10px] border text-left transition-studio ${
                      isSelected
                        ? 'border-sage bg-sage-tint/30 ring-1 ring-sage'
                        : 'border-hairline bg-canvas/60 hover:border-ink/35'
                    }`}
                  >
                    <div className="relative flex aspect-square items-center justify-center bg-studio-well p-3">
                      {imgUrl ? (
                        <img
                          src={imgUrl}
                          alt={item.name}
                          className="h-full w-full object-contain"
                        />
                      ) : (
                        <StudioGarmentSvg
                          category={item.category}
                          accentHex={item.dominant_hex ?? undefined}
                          className="h-14 w-14 text-ink/85"
                        />
                      )}

                      <span
                        title="Drag to slot"
                        className="absolute top-2 left-2 rounded bg-surface/85 p-0.5 text-icon-muted opacity-0 transition-studio group-hover:opacity-100"
                      >
                        <GripVertical className="h-3.5 w-3.5" />
                      </span>

                      {isSelected && (
                        <span className="absolute top-2 right-2 flex h-5 w-5 items-center justify-center rounded-full bg-sage text-on-sage shadow-2xs">
                          <Check className="h-3 w-3 stroke-[2.5]" />
                        </span>
                      )}
                    </div>

                    <div className="space-y-0.5 p-2.5">
                      <p className="garment-micro-label text-[9.5px] text-caption">
                        {item.category}
                        {item.size ? ` · ${item.size}` : ''}
                      </p>
                      <p className="line-clamp-1 text-xs font-semibold text-ink">
                        {item.name}
                      </p>
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </section>

        {/* RIGHT 56%: Weather/Occasion Controls + 5-Slot Tray + Live Card */}
        <section className="space-y-5">
          {/* Weather & Occasion Context + Active 5-Slot Tray */}
          <div className="space-y-4 rounded-[12px] border border-hairline bg-surface p-5">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <span className="text-[10.5px] font-semibold tracking-[0.08em] text-caption uppercase">
                  Curitiba Weather Target
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {WEATHER_CHIPS.map((w) => (
                    <button
                      key={w.id}
                      type="button"
                      onClick={() => setWeatherFocus(w.id)}
                      className={`h-7 rounded-full border px-2.5 text-[11px] font-medium transition-studio ${
                        weatherFocus === w.id
                          ? 'border-ink bg-ink text-on-ink'
                          : 'border-hairline bg-canvas text-secondary hover:text-ink'
                      }`}
                    >
                      {w.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5">
                <span className="text-[10.5px] font-semibold tracking-[0.08em] text-caption uppercase">
                  Occasion
                </span>
                <select
                  aria-label="Builder occasion"
                  value={occasionFocus}
                  onChange={(e) => setOccasionFocus(e.target.value)}
                  className="h-9 w-full rounded-[8px] border border-hairline bg-canvas px-3 text-xs font-medium text-ink"
                >
                  {OCCASION_CHIPS.map((occ) => (
                    <option key={occ} value={occ}>
                      {occ}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Active 5-Slot Drag-to-Swap Tray */}
            <div className="space-y-2 border-t border-hairline pt-4">
              <div className="flex items-center justify-between">
                <span className="text-[10.5px] font-semibold tracking-[0.08em] text-caption uppercase">
                  Active 5-Slot Tray (Click or Drop Garments)
                </span>
                <Button
                  type="button"
                  variant="ai"
                  size="sm"
                  onClick={handleAutoStyle}
                >
                  <Wand2 className="h-3 w-3 stroke-[1.75]" />
                  <span>Auto-Style Combo</span>
                </Button>
              </div>

              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-5">
                {SLOT_DEFINITIONS.map(({ key, label }) => {
                  const id = slottedIds[key]
                  const item = id
                    ? wardrobeItems.find((w) => w.id === id) ?? null
                    : null
                  const path = item?.flatlay_image_path || item?.original_image_path
                  const imgUrl = path ? wardrobeSignedUrls[path] ?? null : null
                  const isDragTarget = dragOverSlot === key

                  return (
                    <div
                      key={key}
                      onDragOver={(e) => {
                        e.preventDefault()
                        setDragOverSlot(key)
                      }}
                      onDragLeave={() => setDragOverSlot(null)}
                      onDrop={(e) => {
                        e.preventDefault()
                        setDragOverSlot(null)
                        try {
                          const raw = e.dataTransfer.getData('application/json')
                          if (!raw) return
                          const parsed = JSON.parse(raw) as { id?: string }
                          const droppedItem = wardrobeItems.find(
                            (w) => w.id === parsed.id
                          )
                          if (droppedItem) assignItemToSlot(droppedItem, key)
                        } catch {
                          // ignore invalid drop payload
                        }
                      }}
                      onClick={() => setPickerCategory(key)}
                      className={`relative flex flex-col items-center rounded-[10px] border p-2 text-center transition-studio ${
                        isDragTarget
                          ? 'border-bronze bg-bronze-tint'
                          : item
                            ? 'border-ink/35 bg-canvas'
                            : 'border-dashed border-hairline bg-canvas/50 hover:border-ink/30'
                      }`}
                    >
                      <span className="garment-micro-label text-[9.5px] text-caption">
                        {label}
                      </span>

                      <div className="my-1.5 flex h-12 w-full items-center justify-center">
                        {item ? (
                          imgUrl ? (
                            <img
                              src={imgUrl}
                              alt={item.name}
                              className="h-full w-full object-contain"
                            />
                          ) : (
                            <StudioGarmentSvg
                              category={key}
                              accentHex={item.dominant_hex ?? undefined}
                              className="h-9 w-9 text-ink"
                            />
                          )
                        ) : (
                          <Plus className="h-4 w-4 text-icon-muted" />
                        )}
                      </div>

                      <span className="line-clamp-1 text-[10px] font-medium text-ink">
                        {item ? item.name : 'Empty'}
                      </span>

                      {item && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation()
                            clearSlot(key)
                          }}
                          aria-label={`Remove ${item.name} from ${label}`}
                          className="absolute top-1 right-1 flex h-4 w-4 items-center justify-center rounded-full bg-surface text-caption hover:text-drift"
                        >
                          <X className="h-2.5 w-2.5" />
                        </button>
                      )}
                    </div>
                  )
                })}
              </div>
            </div>

            {/* Action Buttons */}
            <div className="flex flex-wrap items-center gap-2.5 border-t border-hairline pt-4">
              <Button
                type="button"
                variant="ai"
                size="md"
                disabled={isGeneratingTryOn || slottedItems.length === 0}
                onClick={() => void handleRenderOnMannequin()}
              >
                {isGeneratingTryOn ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Sparkles className="h-4 w-4 stroke-[1.75]" />
                )}
                <span>Render Look on Mannequin v{activeVersion}</span>
              </Button>

              <Button
                type="button"
                variant="primary"
                size="md"
                disabled={isSavingQuickCombo || slottedItems.length === 0}
                onClick={() => void handleSaveComboZeroCredits()}
              >
                {isSavingQuickCombo ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Bookmark className="h-4 w-4 stroke-[1.6]" />
                )}
                <span>Save Combo ($0)</span>
              </Button>

              <Button
                type="button"
                variant="secondary"
                size="md"
                disabled={slottedItems.length === 0}
                onClick={() => setShareOpen(true)}
              >
                <Share2 className="h-4 w-4 stroke-[1.6]" />
                <span>Share PNG</span>
              </Button>
            </div>
          </div>

          {/* Live Editorial Outfit Card Preview */}
          <EditorialOutfitCard
            ownerName={ownerName}
            gender={gender}
            mannequinImageUrl={renderedImageUrl || baseMannequinUrl}
            mannequinVersion={activeVersion}
            occasion={occasionFocus}
            pieces={cardPieces}
            qaStatus={isGeneratingTryOn ? 'pending' : renderedQaStatus}
            variant="hero"
            reasonLine={
              slottedItems.length > 0
                ? `${slottedItems.length} owned pieces staged for ${occasionFocus} (${weatherFocus})`
                : 'Pick or drag items from your Digital Wardrobe on the left to build a look.'
            }
          />
        </section>
      </div>

      {/* Share / Export PNG Modal */}
      <ShareOutfitModal
        open={shareOpen}
        onClose={() => setShareOpen(false)}
        exportInput={{
          ownerName,
          mannequinImageUrl: renderedImageUrl || baseMannequinUrl,
          mannequinVersion: activeVersion,
          occasion: occasionFocus,
          reasonLine: `Built in ATELIER Studio · ${occasionFocus}`,
          pieces: cardPieces,
        }}
      />
    </div>
  )
}
