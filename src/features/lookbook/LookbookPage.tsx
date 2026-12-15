import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  AlertCircle,
  BookOpen,
  Check,
  CheckCircle2,
  ExternalLink,
  Heart,
  Loader2,
  RefreshCw,
  ShoppingBag,
  Sparkles,
  Tag,
  Trash2,
} from 'lucide-react'
import { useAuth } from '@/contexts/AuthContext'
import { useMannequinStudio } from '@/hooks/useMannequinStudio'
import { usePrivateSignedUrls } from '@/hooks/usePrivateSignedUrls'
import { useWardrobe } from '@/hooks/useWardrobe'
import {
  useOutfitsAndWishlist,
  type OutfitWithItems,
  type WearFeedbackChip,
} from '@/hooks/useOutfitsAndWishlist'
import {
  EditorialOutfitCard,
  type EditorialOutfitPiece,
} from '@/components/outfit/EditorialOutfitCard'
import { StudioGarmentSvg } from '@/components/outfit/StudioGarmentSvg'
import { ShareOutfitModal } from '@/components/outfit/ShareOutfitModal'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { extractFirstName, formatBrl } from '@/lib/formatters'
import type { GenderPreset, OutfitQaStatus, WishlistItemRow } from '@/types/database'

type LookbookFilter = 'all' | 'owned' | 'store_urls' | 'favorites'

const FEEDBACK_CHIPS: Array<{ value: WearFeedbackChip; label: string }> = [
  { value: 'just_right', label: 'Just Right' },
  { value: 'too_warm', label: 'Too Warm' },
  { value: 'too_cold', label: 'Too Cold' },
  { value: 'too_formal', label: 'Too Formal' },
  { value: 'too_casual', label: 'Too Casual' },
]

export function LookbookPage() {
  const navigate = useNavigate()
  const { user, profile } = useAuth()
  const { activeMannequin, workingMannequin, urlNonce: manNonce } = useMannequinStudio()
  const {
    items: wardrobeItems,
    signedUrlMap: wardrobeSignedUrls,
    extractProductUrl,
  } = useWardrobe()
  const {
    outfits,
    isLoadingOutfits,
    outfitSignedUrls,
    wishlistItems,
    isLoadingWishlist,
    wearLogs,
    updateOutfitFlags,
    deleteOutfit,
    logOutfitWear,
    updateWishlistItem,
    deleteWishlistItem,
    promoteWishlistToWardrobe,
    isPromotingWishlist,
  } = useOutfitsAndWishlist()

  const [activeTab, setActiveTab] = useState<'lookbook' | 'wishlist'>('lookbook')
  const [lookFilter, setLookFilter] = useState<LookbookFilter>('all')
  const [wearMenuOutfitId, setWearMenuOutfitId] = useState<string | null>(null)
  const [loggingOutfitId, setLoggingOutfitId] = useState<string | null>(null)
  const [shareOutfit, setShareOutfit] = useState<OutfitWithItems | null>(null)
  const [confirmDeleteOutfitId, setConfirmDeleteOutfitId] = useState<string | null>(null)

  // Wishlist tracking state
  const [targetPriceEdits, setTargetPriceEdits] = useState<Record<string, string>>({})
  const [checkingWishlistId, setCheckingWishlistId] = useState<string | null>(null)
  const [promotingWishlistId, setPromotingWishlistId] = useState<string | null>(null)
  const [priceAlerts, setPriceAlerts] = useState<Record<string, string>>({})
  const [statusMessage, setStatusMessage] = useState<string | null>(null)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)

  const targetMannequin = activeMannequin ?? workingMannequin
  const { data: manSignedUrls = {} } = usePrivateSignedUrls(
    'mannequin-renders',
    [targetMannequin?.render_front_path],
    manNonce
  )
  const baseMannequinUrl = targetMannequin?.render_front_path
    ? manSignedUrls[targetMannequin.render_front_path] ?? null
    : null

  const wishlistImagePaths = wishlistItems.map(
    (w) => w.flatlay_image_path || w.product_image_path
  )
  const { data: wishlistSignedUrls = {} } = usePrivateSignedUrls(
    'wardrobe-items',
    wishlistImagePaths
  )

  const ownerName = extractFirstName(
    profile?.display_name ||
      (user?.user_metadata?.given_name as string | undefined) ||
      user?.email ||
      'SAMUEL'
  )
  const gender: GenderPreset = profile?.gender === 'female' ? 'female' : 'male'

  const savedOutfits = useMemo(
    () => outfits.filter((o) => o.is_saved !== false || o.is_favorite),
    [outfits]
  )

  const filteredOutfits = useMemo(() => {
    return savedOutfits.filter((outfit) => {
      const hasStoreUrl = outfit.outfit_items.some((i) => i.slot_source === 'url')
      if (lookFilter === 'owned') return !hasStoreUrl
      if (lookFilter === 'store_urls') return hasStoreUrl
      if (lookFilter === 'favorites') return Boolean(outfit.is_favorite)
      return true
    })
  }, [savedOutfits, lookFilter])

  const buildPiecesForOutfit = (outfit: OutfitWithItems): EditorialOutfitPiece[] =>
    outfit.outfit_items.map((oi) => {
      const owned = oi.wardrobe_item_id
        ? wardrobeItems.find((w) => w.id === oi.wardrobe_item_id) ?? null
        : null
      const wish = oi.wishlist_item_id
        ? wishlistItems.find((w) => w.id === oi.wishlist_item_id) ?? null
        : null
      const ownedPath = owned?.flatlay_image_path || owned?.original_image_path
      const wishPath = wish?.flatlay_image_path || wish?.product_image_path
      const imageUrl = ownedPath
        ? wardrobeSignedUrls[ownedPath] ?? null
        : wishPath
          ? wishlistSignedUrls[wishPath] ?? null
          : null

      return {
        id: oi.id,
        slot: oi.slot,
        displayLabel: oi.display_label,
        slotSource: oi.slot_source,
        imageUrl,
        dominantHex: owned?.dominant_hex ?? wish?.dominant_hex ?? undefined,
        storeName: wish?.store_name ?? owned?.store_name ?? undefined,
        pixPrice: wish?.pix_price ?? null,
      }
    })

  const getLastWornDate = (outfitId: string): string | null => {
    const match = wearLogs.find((wl) => wl.outfit_id === outfitId)
    return match?.worn_date ?? null
  }

  const handleLogWear = async (
    outfit: OutfitWithItems,
    feedbackChip: WearFeedbackChip
  ) => {
    setErrorMessage(null)
    setLoggingOutfitId(outfit.id)
    try {
      await logOutfitWear({ outfit, feedbackChip })
      setWearMenuOutfitId(null)
      setStatusMessage(`Logged "${outfit.title}" to Wear History (${feedbackChip.replace('_', ' ')}).`)
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Failed to log wear.')
    } finally {
      setLoggingOutfitId(null)
    }
  }

  const handleCustomizeOutfit = (outfit: OutfitWithItems) => {
    const params = new URLSearchParams()
    if (outfit.occasion) params.set('occasion', outfit.occasion)
    for (const item of outfit.outfit_items) {
      if (item.wardrobe_item_id) params.set(item.slot, item.wardrobe_item_id)
    }
    navigate(`/builder?${params.toString()}`)
  }

  const handleSaveTargetPrice = async (item: WishlistItemRow) => {
    const raw = targetPriceEdits[item.id]
    if (raw === undefined) return
    const num = raw.trim() === '' ? null : Number(raw)
    if (num !== null && Number.isNaN(num)) return
    setErrorMessage(null)
    try {
      await updateWishlistItem({
        id: item.id,
        patch: { target_pix_price: num },
      })
      setStatusMessage(`Updated target Pix price for "${item.name}".`)
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Failed to update target price.')
    }
  }

  const handleRefreshWishlistPrice = async (item: WishlistItemRow) => {
    if (!item.product_url) return
    setErrorMessage(null)
    setCheckingWishlistId(item.id)
    try {
      const res = await extractProductUrl(item.product_url)
      if (res.status === 'blocked' || res.status === 'error') {
        setPriceAlerts((prev) => ({
          ...prev,
          [item.id]:
            res.message ||
            'Store blocked automated price check — open store link to verify manually.',
        }))
        await updateWishlistItem({
          id: item.id,
          patch: { last_checked_at: new Date().toISOString() },
        })
        return
      }

      const prevPix = item.pix_price
      const nextPix = res.pix_price ?? res.card_price ?? prevPix
      const nextStock = res.in_stock ?? true

      await updateWishlistItem({
        id: item.id,
        patch: {
          pix_price: nextPix,
          card_price: res.card_price ?? item.card_price,
          installments_text: res.installments_text ?? item.installments_text,
          in_stock: nextStock,
          last_checked_at: new Date().toISOString(),
        },
      })

      if (!nextStock) {
        setPriceAlerts((prev) => ({ ...prev, [item.id]: 'Out of stock at store' }))
      } else if (prevPix && nextPix && nextPix < prevPix) {
        setPriceAlerts((prev) => ({
          ...prev,
          [item.id]: `Price dropped ${formatBrl(prevPix - nextPix)}!`,
        }))
      } else if (prevPix && nextPix && nextPix > prevPix) {
        setPriceAlerts((prev) => ({
          ...prev,
          [item.id]: `Price increased +${formatBrl(nextPix - prevPix)}`,
        }))
      } else {
        setPriceAlerts((prev) => ({ ...prev, [item.id]: 'Price & stock up to date' }))
      }
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Could not refresh store price.'
      )
    } finally {
      setCheckingWishlistId(null)
    }
  }

  const handlePromoteBought = async (item: WishlistItemRow) => {
    setErrorMessage(null)
    setPromotingWishlistId(item.id)
    try {
      await promoteWishlistToWardrobe(item)
      setStatusMessage(
        `"${item.name}" promoted to Owned Digital Wardrobe (Wishlist truth preserved).`
      )
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Could not move item to wardrobe.'
      )
    } finally {
      setPromotingWishlistId(null)
    }
  }

  const activeWishlistCount = wishlistItems.filter(
    (w) => !w.converted_wardrobe_item_id
  ).length

  return (
    <div className="space-y-8">
      {/* Header & Top Segmented Tab Switcher */}
      <header className="flex flex-col justify-between gap-4 border-b border-hairline pb-5 sm:flex-row sm:items-end">
        <div>
          <p className="text-[11px] font-semibold tracking-[0.12em] text-caption uppercase">
            Personal Archive · Wishlist ≠ Owned Wardrobe
          </p>
          <h1 className="font-editorial mt-1 text-[34px] leading-tight text-ink sm:text-[42px]">
            Lookbook &amp; Wishlist Shelf
          </h1>
        </div>

        <div className="inline-flex self-start rounded-[8px] border border-hairline bg-surface p-1 text-xs font-semibold sm:self-auto">
          <button
            type="button"
            onClick={() => setActiveTab('lookbook')}
            className={`inline-flex h-8 items-center gap-2 rounded-[6px] px-3.5 transition-studio ${
              activeTab === 'lookbook'
                ? 'bg-ink text-on-ink'
                : 'text-secondary hover:text-ink'
            }`}
          >
            <BookOpen className="h-3.5 w-3.5 stroke-[1.6]" />
            <span>Saved Lookbook</span>
            <span className="tabular-nums opacity-75">{savedOutfits.length}</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('wishlist')}
            className={`inline-flex h-8 items-center gap-2 rounded-[6px] px-3.5 transition-studio ${
              activeTab === 'wishlist'
                ? 'bg-ink text-on-ink'
                : 'text-secondary hover:text-ink'
            }`}
          >
            <ShoppingBag className="h-3.5 w-3.5 stroke-[1.6]" />
            <span>Wishlist Shelf</span>
            <span className="tabular-nums opacity-75">{activeWishlistCount}</span>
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
          className="flex items-center gap-2 rounded-[10px] border border-sage/30 bg-sage-tint px-4 py-3 text-xs font-medium text-ink"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0 stroke-[1.75] text-sage" />
          <span>{statusMessage}</span>
        </div>
      )}

      {/* TAB 1: SAVED LOOKBOOK */}
      {activeTab === 'lookbook' ? (
        <section className="space-y-6">
          {/* Filter Pills */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  { id: 'all', label: 'All Saved' },
                  { id: 'owned', label: 'Owned Only' },
                  { id: 'store_urls', label: 'Includes Store URLs' },
                  { id: 'favorites', label: 'Favorites' },
                ] as const
              ).map((pill) => {
                const active = lookFilter === pill.id
                return (
                  <button
                    key={pill.id}
                    type="button"
                    onClick={() => setLookFilter(pill.id)}
                    className={`h-8 rounded-full border px-3.5 text-xs font-medium transition-studio ${
                      active
                        ? 'border-ink bg-ink text-on-ink'
                        : 'border-hairline bg-surface text-secondary hover:text-ink'
                    }`}
                  >
                    {pill.label}
                  </button>
                )
              })}
            </div>

            <span className="tabular-nums text-xs text-caption">
              {wearLogs.length} total wear{wearLogs.length === 1 ? '' : 's'} logged
            </span>
          </div>

          {isLoadingOutfits ? (
            <div className="flex min-h-[260px] items-center justify-center rounded-[12px] border border-hairline bg-surface">
              <Loader2 className="h-5 w-5 animate-spin text-bronze" />
            </div>
          ) : filteredOutfits.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-[12px] border border-dashed border-hairline bg-surface px-6 py-16 text-center">
              <BookOpen className="h-8 w-8 stroke-[1.4] text-icon-muted" />
              <h2 className="font-editorial mt-4 text-[28px] text-ink">
                No Saved Looks Here Yet
              </h2>
              <p className="mt-1.5 max-w-md text-sm text-secondary">
                Save an outfit from Instant Virtual Try-On or compose a $0 combo in the Outfit Builder to archive it in your Personal Lookbook.
              </p>
              <div className="mt-6 flex flex-wrap justify-center gap-3">
                <Button variant="ai" size="md" onClick={() => navigate('/try-on')}>
                  <Sparkles className="h-4 w-4 stroke-[1.75]" />
                  <span>Open Virtual Try-On</span>
                </Button>
                <Button
                  variant="secondary"
                  size="md"
                  onClick={() => navigate('/builder')}
                >
                  <span>Open Outfit Builder</span>
                </Button>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-6 md:grid-cols-2 xl:grid-cols-3">
              {filteredOutfits.map((outfit) => {
                const renderUrl = outfit.render_front_path
                  ? outfitSignedUrls[outfit.render_front_path] ?? null
                  : null
                const pieces = buildPiecesForOutfit(outfit)
                const lastWorn = getLastWornDate(outfit.id)
                const wearExpanded = wearMenuOutfitId === outfit.id

                return (
                  <div key={outfit.id} className="flex flex-col gap-2">
                    <EditorialOutfitCard
                      ownerName={ownerName}
                      gender={gender}
                      mannequinImageUrl={renderUrl || baseMannequinUrl}
                      mannequinVersion={outfit.mannequin_version ?? 1}
                      occasion={outfit.occasion}
                      reasonLine={outfit.reason_line || outfit.title}
                      pieces={pieces}
                      qaStatus={(outfit.qa_status as OutfitQaStatus) ?? 'verified'}
                      variant="compact"
                      showFooterActions
                      onOpen={() => navigate(`/outfit/${outfit.id}`)}
                      onCustomize={() => handleCustomizeOutfit(outfit)}
                      onDownload={() => setShareOutfit(outfit)}
                      onShare={() => setShareOutfit(outfit)}
                    />

                    {/* Quiet Lookbook Wear-Logging & Favorite Strip */}
                    <div className="space-y-2 rounded-[10px] border border-hairline bg-surface px-3.5 py-2.5 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() =>
                              setWearMenuOutfitId(wearExpanded ? null : outfit.id)
                            }
                            className="inline-flex h-7 items-center gap-1.5 rounded-[6px] border border-hairline bg-canvas px-2.5 font-medium text-ink transition-studio hover:bg-studio-well"
                          >
                            <Check className="h-3 w-3 stroke-[1.8] text-sage" />
                            <span>Wear This Today</span>
                          </button>

                          {lastWorn && (
                            <span className="tabular-nums text-[11px] text-caption">
                              Last worn {lastWorn}
                            </span>
                          )}
                        </div>

                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() =>
                              void updateOutfitFlags({
                                id: outfit.id,
                                patch: { is_favorite: !outfit.is_favorite },
                              })
                            }
                            aria-label="Toggle favorite"
                            className="inline-flex h-7 w-7 items-center justify-center rounded-[6px] text-secondary hover:bg-studio-well"
                          >
                            <Heart
                              className={`h-3.5 w-3.5 stroke-[1.6] ${
                                outfit.is_favorite
                                  ? 'fill-drift text-drift'
                                  : ''
                              }`}
                            />
                          </button>

                          {confirmDeleteOutfitId === outfit.id ? (
                            <button
                              type="button"
                              onClick={() => {
                                void deleteOutfit(outfit)
                                setConfirmDeleteOutfitId(null)
                              }}
                              className="rounded-[6px] bg-drift-tint px-2 py-1 text-[10.5px] font-semibold text-drift"
                            >
                              Confirm
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteOutfitId(outfit.id)}
                              aria-label="Delete saved look"
                              className="inline-flex h-7 w-7 items-center justify-center rounded-[6px] text-caption hover:bg-drift-tint hover:text-drift"
                            >
                              <Trash2 className="h-3.5 w-3.5 stroke-[1.6]" />
                            </button>
                          )}
                        </div>
                      </div>

                      {wearExpanded && (
                        <div className="flex flex-wrap items-center gap-1.5 border-t border-hairline pt-2">
                          <span className="text-[10.5px] text-caption">How did it feel?</span>
                          {FEEDBACK_CHIPS.map((chip) => (
                            <button
                              key={chip.value}
                              type="button"
                              disabled={loggingOutfitId === outfit.id}
                              onClick={() => void handleLogWear(outfit, chip.value)}
                              className="rounded-full border border-hairline bg-canvas px-2.5 py-0.5 text-[10.5px] font-medium text-ink transition-studio hover:border-ink hover:bg-studio-well"
                            >
                              {chip.label}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </section>
      ) : (
        /* TAB 2: WISHLIST SHELF (Store URLs kept strictly separate from Owned Wardrobe) */
        <section className="space-y-5">
          {isLoadingWishlist ? (
            <div className="flex min-h-[240px] items-center justify-center rounded-[12px] border border-hairline bg-surface">
              <Loader2 className="h-5 w-5 animate-spin text-bronze" />
            </div>
          ) : wishlistItems.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-[12px] border border-dashed border-hairline bg-surface px-6 py-16 text-center">
              <ShoppingBag className="h-8 w-8 stroke-[1.4] text-icon-muted" />
              <h2 className="font-editorial mt-4 text-[28px] text-ink">
                Your Store URL Wishlist Shelf is Empty
              </h2>
              <p className="mt-1.5 max-w-md text-sm text-secondary">
                Paste any Renner, C&amp;A, Zara, or online store link in Virtual Try-On—items land here so your real Digital Wardrobe stays 100% honest until you mark &ldquo;I bought it&rdquo;.
              </p>
              <Button
                variant="ai"
                size="md"
                onClick={() => navigate('/try-on')}
                className="mt-6"
              >
                <Sparkles className="h-4 w-4 stroke-[1.75]" />
                <span>Paste Store URL to Try On</span>
              </Button>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              {wishlistItems.map((item) => {
                const imgPath = item.flatlay_image_path || item.product_image_path
                const imgUrl = imgPath ? wishlistSignedUrls[imgPath] ?? null : null
                const converted = Boolean(item.converted_wardrobe_item_id)
                const targetHit =
                  item.target_pix_price !== null &&
                  item.pix_price !== null &&
                  item.pix_price <= item.target_pix_price
                const alertMsg = priceAlerts[item.id]
                const targetDraft =
                  targetPriceEdits[item.id] ??
                  (item.target_pix_price !== null ? String(item.target_pix_price) : '')

                return (
                  <article
                    key={item.id}
                    className="flex flex-col justify-between gap-4 rounded-[12px] border border-hairline bg-surface p-5 shadow-[var(--shadow-card)]"
                  >
                    <div className="flex items-start gap-4">
                      <div className="flex h-24 w-24 shrink-0 items-center justify-center rounded-[10px] border border-hairline bg-studio-well p-2">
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
                            className="h-14 w-14 text-ink"
                          />
                        )}
                      </div>

                      <div className="min-w-0 flex-1 space-y-1.5">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="garment-micro-label text-[10px] text-caption">
                            {item.store_name || item.brand || 'Online Store'} ·{' '}
                            {item.category}
                          </span>
                          {converted ? (
                            <Badge variant="verified" className="text-[10px]">
                              In Owned Wardrobe
                            </Badge>
                          ) : item.in_stock === false ? (
                            <Badge variant="drift" className="text-[10px]">
                              Out of Stock
                            </Badge>
                          ) : (
                            <Badge variant="neutral" className="text-[10px]">
                              In Stock
                            </Badge>
                          )}
                          {targetHit && (
                            <Badge variant="verified" className="text-[10px]">
                              Target Pix Hit!
                            </Badge>
                          )}
                        </div>

                        <h3 className="text-sm font-semibold text-ink">{item.name}</h3>

                        <div className="tabular-nums flex flex-wrap items-baseline gap-x-3 gap-y-1 text-xs">
                          <span className="text-base font-bold text-ink">
                            {item.pix_price ? `${formatBrl(item.pix_price)} Pix` : 'Pix R$ —'}
                          </span>
                          {item.card_price && item.card_price !== item.pix_price && (
                            <span className="text-secondary">
                              Card {formatBrl(item.card_price)}
                            </span>
                          )}
                          {item.installments_text && (
                            <span className="text-caption">{item.installments_text}</span>
                          )}
                        </div>

                        {alertMsg && (
                          <p className="text-[11px] font-medium text-ink">
                            {alertMsg}
                          </p>
                        )}
                      </div>
                    </div>

                    {/* Target Pix Price Alert Control */}
                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-[8px] border border-hairline bg-canvas/70 px-3 py-2 text-xs">
                      <div className="flex items-center gap-2">
                        <Tag className="h-3.5 w-3.5 stroke-[1.6] text-caption" />
                        <span className="text-secondary">Target Pix R$:</span>
                        <input
                          type="number"
                          step="1"
                          value={targetDraft}
                          onChange={(e) =>
                            setTargetPriceEdits((prev) => ({
                              ...prev,
                              [item.id]: e.target.value,
                            }))
                          }
                          placeholder="e.g. 149"
                          className="tabular-nums h-7 w-24 rounded border border-hairline bg-surface px-2 text-xs text-ink"
                        />
                        {targetPriceEdits[item.id] !== undefined && (
                          <button
                            type="button"
                            onClick={() => void handleSaveTargetPrice(item)}
                            className="rounded bg-ink px-2 py-1 text-[10.5px] font-semibold text-on-ink"
                          >
                            Save
                          </button>
                        )}
                      </div>

                      {item.last_checked_at && (
                        <span className="tabular-nums text-[10.5px] text-caption">
                          Checked{' '}
                          {new Date(item.last_checked_at).toLocaleDateString('pt-BR')}
                        </span>
                      )}
                    </div>

                    {/* Footer Actions */}
                    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-hairline pt-3">
                      <div className="flex flex-wrap items-center gap-2">
                        {item.product_url && (
                          <Button
                            type="button"
                            variant="secondary"
                            size="sm"
                            disabled={checkingWishlistId === item.id}
                            onClick={() => void handleRefreshWishlistPrice(item)}
                          >
                            <RefreshCw
                              className={`h-3 w-3 stroke-[1.6] ${
                                checkingWishlistId === item.id ? 'animate-spin' : ''
                              }`}
                            />
                            <span>Check Price</span>
                          </Button>
                        )}

                        {item.product_url && (
                          <Button
                            type="button"
                            variant="ai"
                            size="sm"
                            onClick={() =>
                              navigate(
                                `/try-on?url=${encodeURIComponent(item.product_url!)}`
                              )
                            }
                          >
                            <Sparkles className="h-3 w-3 stroke-[1.75]" />
                            <span>Try On</span>
                          </Button>
                        )}

                        {item.product_url && (
                          <a
                            href={item.product_url}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex h-8 items-center gap-1 rounded-[8px] border border-hairline bg-canvas px-2.5 text-xs font-medium text-secondary hover:text-ink"
                          >
                            <span>Store</span>
                            <ExternalLink className="h-3 w-3" />
                          </a>
                        )}
                      </div>

                      <div className="flex items-center gap-1.5">
                        {!converted && (
                          <Button
                            type="button"
                            variant="primary"
                            size="sm"
                            disabled={
                              isPromotingWishlist && promotingWishlistId === item.id
                            }
                            onClick={() => void handlePromoteBought(item)}
                          >
                            {isPromotingWishlist && promotingWishlistId === item.id ? (
                              <Loader2 className="h-3 w-3 animate-spin" />
                            ) : (
                              <ShoppingBag className="h-3 w-3 stroke-[1.75]" />
                            )}
                            <span>I Bought It</span>
                          </Button>
                        )}

                        <button
                          type="button"
                          onClick={() => void deleteWishlistItem(item)}
                          aria-label={`Remove ${item.name} from wishlist`}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-[8px] text-caption transition-studio hover:bg-drift-tint hover:text-drift"
                        >
                          <Trash2 className="h-3.5 w-3.5 stroke-[1.6]" />
                        </button>
                      </div>
                    </div>
                  </article>
                )
              })}
            </div>
          )}
        </section>
      )}

      {/* Share / Download PNG Modal */}
      {shareOutfit && (
        <ShareOutfitModal
          open={Boolean(shareOutfit)}
          onClose={() => setShareOutfit(null)}
          exportInput={{
            ownerName,
            mannequinImageUrl:
              (shareOutfit.render_front_path
                ? outfitSignedUrls[shareOutfit.render_front_path]
                : null) || baseMannequinUrl,
            mannequinVersion: shareOutfit.mannequin_version ?? 1,
            occasion: shareOutfit.occasion,
            reasonLine: shareOutfit.reason_line || shareOutfit.title,
            pieces: buildPiecesForOutfit(shareOutfit),
          }}
        />
      )}
    </div>
  )
}
