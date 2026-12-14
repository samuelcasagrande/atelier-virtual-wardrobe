import { useEffect, useMemo, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import {
  AlertCircle,
  ArrowLeft,
  Bookmark,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Heart,
  Loader2,
  Lock,
  Maximize2,
  Share2,
  ShoppingBag,
  SlidersHorizontal,
} from 'lucide-react'
import { useAuth } from '@/contexts/AuthContext'
import { useMannequinStudio } from '@/hooks/useMannequinStudio'
import { useWardrobe } from '@/hooks/useWardrobe'
import {
  useOutfitsAndWishlist,
  type QaReportShape,
} from '@/hooks/useOutfitsAndWishlist'
import { usePrivateSignedUrls } from '@/hooks/usePrivateSignedUrls'
import {
  EditorialOutfitCard,
  type EditorialOutfitPiece,
} from '@/components/outfit/EditorialOutfitCard'
import { StudioGarmentSvg } from '@/components/outfit/StudioGarmentSvg'
import { ShareOutfitModal } from '@/components/outfit/ShareOutfitModal'
import { TruthSliderModal } from '@/features/try-on/components/TruthSliderModal'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { extractFirstName, formatBrl } from '@/lib/formatters'
import type { GenderPreset, OutfitQaStatus } from '@/types/database'

export function OutfitDetailPage() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const { user, profile } = useAuth()
  const { mannequins, activeMannequin, urlNonce: manNonce } = useMannequinStudio()
  const { items: wardrobeItems, signedUrlMap: wardrobeSignedUrls } = useWardrobe()
  const {
    outfits,
    isLoadingOutfits,
    outfitSignedUrls,
    wishlistItems,
    promoteWishlistToWardrobe,
    isPromotingWishlist,
    updateOutfitFlags,
    logOutfitWear,
  } = useOutfitsAndWishlist()

  const [shareOpen, setShareOpen] = useState(false)
  const [truthSliderOpen, setTruthSliderOpen] = useState(false)
  const [statusBanner, setStatusBanner] = useState<string | null>(null)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [promotingId, setPromotingId] = useState<string | null>(null)
  const [wearLogged, setWearLogged] = useState(false)

  const currentIndex = useMemo(
    () => outfits.findIndex((o) => o.id === id),
    [outfits, id]
  )
  const outfit = currentIndex >= 0 ? outfits[currentIndex] : null
  const prevOutfit = currentIndex > 0 ? outfits[currentIndex - 1] : null
  const nextOutfit =
    currentIndex >= 0 && currentIndex < outfits.length - 1
      ? outfits[currentIndex + 1]
      : null

  // Keyboard shortcuts (`←` / `→` navigate looks)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (shareOpen || truthSliderOpen) return
      if (e.key === 'ArrowLeft' && prevOutfit) {
        navigate(`/outfit/${prevOutfit.id}`)
      } else if (e.key === 'ArrowRight' && nextOutfit) {
        navigate(`/outfit/${nextOutfit.id}`)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [prevOutfit, nextOutfit, navigate, shareOpen, truthSliderOpen])

  const linkedMannequin =
    mannequins.find((m) => m.id === outfit?.mannequin_id) ?? activeMannequin
  const { data: manSignedUrls = {} } = usePrivateSignedUrls(
    'mannequin-renders',
    [linkedMannequin?.render_front_path],
    manNonce
  )
  const baseMannequinUrl = linkedMannequin?.render_front_path
    ? manSignedUrls[linkedMannequin.render_front_path] ?? null
    : null

  const wishlistPaths = wishlistItems.map(
    (w) => w.flatlay_image_path || w.product_image_path
  )
  const { data: wishlistSignedUrls = {} } = usePrivateSignedUrls(
    'wardrobe-items',
    wishlistPaths
  )

  const ownerName = extractFirstName(
    profile?.display_name ||
      (user?.user_metadata?.given_name as string | undefined) ||
      user?.email ||
      'SAMUEL'
  )
  const gender: GenderPreset = profile?.gender === 'female' ? 'female' : 'male'

  if (isLoadingOutfits) {
    return (
      <div className="flex min-h-[320px] flex-col items-center justify-center gap-2.5">
        <Loader2 className="h-5 w-5 animate-spin text-bronze" />
        <span className="text-xs text-caption">Loading editorial outfit card...</span>
      </div>
    )
  }

  if (!outfit) {
    return (
      <div className="mx-auto max-w-xl py-12 text-center">
        <div className="space-y-4 rounded-[12px] border border-hairline bg-surface p-8">
          <h1 className="font-editorial text-[32px] text-ink">Outfit Not Found</h1>
          <p className="text-sm text-secondary">
            This outfit may be a homepage preview or was deleted from your lookbook. Create a live virtual try-on to inspect full provenance and export PNGs.
          </p>
          <div className="flex justify-center gap-3 pt-2">
            <Button variant="secondary" size="md" onClick={() => navigate('/')}>
              Back to Home
            </Button>
            <Button variant="ai" size="md" onClick={() => navigate('/try-on')}>
              Open Virtual Try-On
            </Button>
          </div>
        </div>
      </div>
    )
  }

  const renderUrl = outfit.render_front_path
    ? outfitSignedUrls[outfit.render_front_path] ?? null
    : null
  const qaStatus: OutfitQaStatus = (outfit.qa_status as OutfitQaStatus) ?? 'verified'
  const qaReport = (outfit.qa_report as QaReportShape | null) ?? null

  const resolvedPieces = outfit.outfit_items.map((oi) => {
    const owned = oi.wardrobe_item_id
      ? wardrobeItems.find((w) => w.id === oi.wardrobe_item_id) ?? null
      : null
    const wish = oi.wishlist_item_id
      ? wishlistItems.find((w) => w.id === oi.wishlist_item_id) ?? null
      : null

    const ownedPath = owned?.flatlay_image_path || owned?.original_image_path
    const wishPath = wish?.flatlay_image_path || wish?.product_image_path
    const imgUrl = ownedPath
      ? wardrobeSignedUrls[ownedPath] ?? null
      : wishPath
        ? wishlistSignedUrls[wishPath] ?? null
        : null

    const qaCheck = qaReport?.color_checks?.find(
      (c) => c.slot.toLowerCase() === oi.slot.toLowerCase()
    )

    return {
      outfitItem: oi,
      owned,
      wish,
      imageUrl: imgUrl,
      dominantHex: owned?.dominant_hex ?? wish?.dominant_hex ?? undefined,
      colorName: owned?.color_name ?? wish?.variant_color_name ?? undefined,
      brand: owned?.brand ?? wish?.brand ?? undefined,
      storeName: owned?.store_name ?? wish?.store_name ?? undefined,
      pixPrice: wish?.pix_price ?? null,
      cardPrice: wish?.card_price ?? null,
      installmentsText: wish?.installments_text ?? null,
      productUrl: wish?.product_url ?? owned?.product_url ?? null,
      qaCheck,
    }
  })

  const cardPieces: EditorialOutfitPiece[] = resolvedPieces.map((rp) => ({
    id: rp.outfitItem.id,
    slot: rp.outfitItem.slot,
    displayLabel: rp.outfitItem.display_label,
    slotSource: rp.outfitItem.slot_source,
    imageUrl: rp.imageUrl,
    dominantHex: rp.dominantHex,
    storeName: rp.storeName,
    pixPrice: rp.pixPrice,
  }))

  const handlePromoteBought = async (wishId: string) => {
    const wish = wishlistItems.find((w) => w.id === wishId)
    if (!wish) return
    setErrorMessage(null)
    setPromotingId(wishId)
    try {
      await promoteWishlistToWardrobe(wish)
      setStatusBanner(
        `"${wish.name}" moved from Wishlist to your Owned Digital Wardrobe.`
      )
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Could not move item to wardrobe.'
      )
    } finally {
      setPromotingId(null)
    }
  }

  const handleWearToday = async () => {
    setErrorMessage(null)
    try {
      await logOutfitWear({ outfit, feedbackChip: 'just_right' })
      setWearLogged(true)
      setStatusBanner('Logged to your Wear History for today.')
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Failed to log wear.')
    }
  }

  return (
    <div className="space-y-6">
      {/* Top Provenance & Navigation Strip */}
      <header className="flex flex-col justify-between gap-4 border-b border-hairline pb-5 lg:flex-row lg:items-center">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => navigate('/lookbook')}
              className="inline-flex items-center gap-1 text-xs font-medium text-secondary transition-studio hover:text-ink"
            >
              <ArrowLeft className="h-3.5 w-3.5 stroke-[1.6]" />
              <span>Lookbook</span>
            </button>
            <span className="text-hairline">·</span>
            <Badge variant={qaStatus === 'verified' ? 'verified' : qaStatus === 'manual_bridge' ? 'neutral' : 'drift'}>
              <Lock className="h-3 w-3 stroke-[1.75]" />
              <span>
                Mannequin v{outfit.mannequin_version ?? 1} · 5 references · {qaStatus}
              </span>
            </Badge>
          </div>
          <h1 className="font-editorial text-[32px] leading-tight text-ink sm:text-[38px]">
            {outfit.title}
          </h1>
        </div>

        {/* Action Strip */}
        <div className="flex flex-wrap items-center gap-2">
          {(prevOutfit || nextOutfit) && (
            <div className="inline-flex items-center rounded-[8px] border border-hairline bg-surface p-0.5">
              <button
                type="button"
                disabled={!prevOutfit}
                onClick={() => prevOutfit && navigate(`/outfit/${prevOutfit.id}`)}
                aria-label="Previous look"
                className="inline-flex h-8 w-8 items-center justify-center rounded-[6px] text-secondary hover:bg-studio-well hover:text-ink disabled:opacity-30"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button
                type="button"
                disabled={!nextOutfit}
                onClick={() => nextOutfit && navigate(`/outfit/${nextOutfit.id}`)}
                aria-label="Next look"
                className="inline-flex h-8 w-8 items-center justify-center rounded-[6px] text-secondary hover:bg-studio-well hover:text-ink disabled:opacity-30"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          )}

          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={() => setTruthSliderOpen(true)}
          >
            <Maximize2 className="h-3.5 w-3.5 stroke-[1.6]" />
            <span>Truth Slider</span>
          </Button>

          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={() =>
              void updateOutfitFlags({
                id: outfit.id,
                patch: { is_favorite: !outfit.is_favorite },
              })
            }
          >
            <Heart
              className={`h-3.5 w-3.5 stroke-[1.6] ${
                outfit.is_favorite ? 'fill-drift text-drift' : ''
              }`}
            />
            <span>{outfit.is_favorite ? 'Favorited' : 'Favorite'}</span>
          </Button>

          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={() =>
              void updateOutfitFlags({
                id: outfit.id,
                patch: { is_saved: !outfit.is_saved },
              })
            }
          >
            <Bookmark className="h-3.5 w-3.5 stroke-[1.6]" />
            <span>{outfit.is_saved ? 'Saved' : 'Save Look'}</span>
          </Button>

          <Button
            type="button"
            variant="primary"
            size="sm"
            onClick={() => setShareOpen(true)}
          >
            <Share2 className="h-3.5 w-3.5 stroke-[1.6]" />
            <span>Share / Export PNG</span>
          </Button>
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

      {statusBanner && (
        <div
          role="status"
          className="flex items-center gap-2 rounded-[10px] border border-sage/30 bg-sage-tint px-4 py-3 text-xs font-medium text-ink"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0 stroke-[1.75] text-sage" />
          <span>{statusBanner}</span>
        </div>
      )}

      {/* Main Split: Left 58% Editorial Card | Right 42% Interactive Piece Inspector */}
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[58%_42%]">
        <EditorialOutfitCard
          ownerName={ownerName}
          gender={gender}
          mannequinImageUrl={renderUrl || baseMannequinUrl}
          mannequinVersion={outfit.mannequin_version ?? 1}
          occasion={outfit.occasion}
          reasonLine={outfit.reason_line}
          pieces={cardPieces}
          qaStatus={qaStatus}
          variant="hero"
        />

        {/* Interactive Piece Inspector */}
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-editorial text-[26px] leading-tight text-ink">
              Interactive Piece Inspector
            </h2>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              disabled={wearLogged}
              onClick={() => void handleWearToday()}
            >
              <Check className="h-3.5 w-3.5 stroke-[1.75]" />
              <span>{wearLogged ? 'Worn Today' : 'Wear This Today'}</span>
            </Button>
          </div>

          <div className="space-y-3">
            {resolvedPieces.map((rp) => {
              const isWishlist = rp.outfitItem.slot_source === 'url' && Boolean(rp.wish)
              const alreadyConverted = Boolean(rp.wish?.converted_wardrobe_item_id)

              return (
                <div
                  key={rp.outfitItem.id}
                  className="space-y-3 rounded-[12px] border border-hairline bg-surface p-4"
                >
                  <div className="flex items-start gap-3.5">
                    <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-[8px] border border-hairline bg-studio-well p-2">
                      {rp.imageUrl ? (
                        <img
                          src={rp.imageUrl}
                          alt={rp.outfitItem.display_label}
                          className="h-full w-full object-contain"
                        />
                      ) : (
                        <StudioGarmentSvg
                          category={rp.outfitItem.slot}
                          accentHex={rp.dominantHex}
                          className="h-10 w-10 text-ink"
                        />
                      )}
                    </div>

                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center justify-between gap-1.5">
                        <span className="garment-micro-label text-[10px] text-caption">
                          {rp.outfitItem.slot}
                        </span>
                        {isWishlist && !alreadyConverted ? (
                          <Badge variant="neutral" className="text-[10px]">
                            Wishlist · Store URL
                          </Badge>
                        ) : (
                          <Badge variant="verified" className="text-[10px]">
                            In Wardrobe
                          </Badge>
                        )}
                      </div>

                      <h3 className="truncate text-sm font-semibold text-ink">
                        {rp.owned?.name || rp.wish?.name || rp.outfitItem.display_label}
                      </h3>

                      <p className="tabular-nums text-xs text-secondary">
                        {[
                          rp.brand || rp.storeName || 'Personal Closet',
                          rp.colorName || null,
                          rp.pixPrice ? `${formatBrl(rp.pixPrice)} Pix` : null,
                          rp.installmentsText || null,
                        ]
                          .filter(Boolean)
                          .join(' · ')}
                      </p>
                    </div>
                  </div>

                  {/* Color-Truth Swatch Pair (from Earned Trust QA Report) */}
                  {rp.qaCheck && (
                    <div className="flex items-center justify-between rounded-[8px] border border-hairline bg-canvas px-3 py-2 text-[11px]">
                      <div className="flex items-center gap-2">
                        <span
                          style={{ backgroundColor: rp.qaCheck.store_hex }}
                          className="h-3.5 w-3.5 rounded-full border border-hairline"
                        />
                        <span
                          style={{ backgroundColor: rp.qaCheck.render_hex }}
                          className="h-3.5 w-3.5 rounded-full border border-hairline"
                        />
                        <span className="tabular-nums text-secondary">
                          Color-Truth: {rp.qaCheck.store_hex} → {rp.qaCheck.render_hex} (ΔE{' '}
                          {Number(rp.qaCheck.delta_e).toFixed(1)})
                        </span>
                      </div>
                      <span
                        className={`font-semibold ${
                          rp.qaCheck.passed ? 'text-sage' : 'text-drift'
                        }`}
                      >
                        {rp.qaCheck.passed ? 'Matched' : 'Drift'}
                      </span>
                    </div>
                  )}

                  {/* Per-Piece Actions */}
                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-hairline pt-2.5">
                    <div className="flex items-center gap-2">
                      <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        onClick={() =>
                          navigate(
                            rp.owned
                              ? `/try-on?wardrobe_item=${rp.owned.id}`
                              : '/try-on'
                          )
                        }
                      >
                        <SlidersHorizontal className="h-3 w-3 stroke-[1.6]" />
                        <span>Swap Piece</span>
                      </Button>

                      {rp.productUrl && (
                        <a
                          href={rp.productUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex h-8 items-center gap-1 rounded-[8px] border border-hairline bg-canvas px-2.5 text-xs font-medium text-secondary hover:text-ink"
                        >
                          <span>Store</span>
                          <ExternalLink className="h-3 w-3" />
                        </a>
                      )}
                    </div>

                    {isWishlist && rp.wish && !alreadyConverted && (
                      <Button
                        type="button"
                        variant="primary"
                        size="sm"
                        disabled={isPromotingWishlist && promotingId === rp.wish.id}
                        onClick={() => void handlePromoteBought(rp.wish!.id)}
                      >
                        {isPromotingWishlist && promotingId === rp.wish.id ? (
                          <Loader2 className="h-3 w-3 animate-spin" />
                        ) : (
                          <ShoppingBag className="h-3 w-3 stroke-[1.75]" />
                        )}
                        <span>I Bought It → Wardrobe</span>
                      </Button>
                    )}
                  </div>
                </div>
              )
            })}
          </div>
        </section>
      </div>

      {/* Interactive Before/After Truth Slider Viewer */}
      <TruthSliderModal
        open={truthSliderOpen}
        onClose={() => setTruthSliderOpen(false)}
        beforeImageUrl={baseMannequinUrl}
        afterImageUrl={renderUrl}
        mannequinVersion={outfit.mannequin_version ?? 1}
        title={outfit.title}
      />

      {/* Share / Export PNG Modal */}
      <ShareOutfitModal
        open={shareOpen}
        onClose={() => setShareOpen(false)}
        exportInput={{
          ownerName,
          mannequinImageUrl: renderUrl || baseMannequinUrl,
          mannequinVersion: outfit.mannequin_version ?? 1,
          occasion: outfit.occasion,
          reasonLine: outfit.reason_line,
          pieces: resolvedPieces.map((rp) => ({
            id: rp.outfitItem.id,
            slot: rp.outfitItem.slot,
            displayLabel: rp.outfitItem.display_label,
            slotSource: rp.outfitItem.slot_source,
            imageUrl: rp.imageUrl,
            dominantHex: rp.dominantHex,
            storeName: rp.storeName,
            brand: rp.brand,
            pixPrice: rp.pixPrice,
            cardPrice: rp.cardPrice,
          })),
        }}
      />
    </div>
  )
}
