import { AlertTriangle, Download, ExternalLink, Lock, Share2, SlidersHorizontal } from 'lucide-react'
import type {
  GarmentCategory,
  GenderPreset,
  OutfitQaStatus,
  SlotSourceType,
} from '@/types/database'
import { extractFirstName, formatBrl } from '@/lib/formatters'
import { Badge } from '@/components/ui/Badge'
import { StudioGarmentSvg, StudioMannequinFigure } from '@/components/outfit/StudioGarmentSvg'

export interface EditorialOutfitPiece {
  id: string
  slot: GarmentCategory
  displayLabel: string
  slotSource: SlotSourceType
  imageUrl?: string | null
  dominantHex?: string
  storeName?: string | null
  pixPrice?: number | null
}

export interface EditorialOutfitCardProps {
  ownerName: string
  gender?: GenderPreset
  mannequinImageUrl?: string | null
  mannequinVersion?: number
  pieces: EditorialOutfitPiece[]
  qaStatus?: OutfitQaStatus
  occasion?: string | null
  reasonLine?: string | null
  variant?: 'compact' | 'standard' | 'hero'
  showFooterActions?: boolean
  onOpen?: () => void
  onCustomize?: () => void
  onDownload?: () => void
  onShare?: () => void
  className?: string
}

/**
 * ATELIER Signature Component — `<EditorialOutfitCard />`
 *
 * Strictly implements the two-column studio layout from Stitch & PROJECT_SPEC.md:
 * - Left ~58%: Full-body mannequin on seamless `#E2E1DF` (light) / `#201F1D` (dark)
 *   cyclorama (`object-contain` portrait framing so head and shoes NEVER crop).
 * - Right ~42%: `#FFFFFF` (light) / `#1B1A18` (dark) surface panel separated by a
 *   1px vertical hairline divider, bold centered uppercase first name (20px, 0.12em),
 *   vertical hairline-framed flat-lay garment stack, and centered uppercase micro-labels.
 */
export function EditorialOutfitCard({
  ownerName,
  gender = 'male',
  mannequinImageUrl,
  mannequinVersion = 1,
  pieces,
  qaStatus = 'verified',
  occasion,
  reasonLine,
  variant = 'standard',
  showFooterActions = false,
  onOpen,
  onCustomize,
  onDownload,
  onShare,
  className = '',
}: EditorialOutfitCardProps) {
  const uppercaseFirstName = extractFirstName(ownerName)

  const outerwearHex = pieces.find((p) => p.slot === 'outerwear')?.dominantHex
  const topHex = pieces.find((p) => p.slot === 'tops')?.dominantHex
  const bottomHex = pieces.find((p) => p.slot === 'bottoms')?.dominantHex
  const shoeHex = pieces.find((p) => p.slot === 'shoes')?.dominantHex

  const ownedCount = pieces.filter((p) => p.slotSource !== 'url').length
  const urlCount = pieces.filter((p) => p.slotSource === 'url').length

  const minHeightClass =
    variant === 'hero'
      ? 'min-h-[540px] sm:min-h-[600px]'
      : variant === 'compact'
        ? 'min-h-[430px]'
        : 'min-h-[490px]'

  return (
    <article
      className={`group flex flex-col overflow-hidden rounded-[12px] border border-hairline bg-surface shadow-[var(--shadow-card)] transition-studio ${className}`}
    >
      {/* Signature 58% / 42% Two-Column Studio Frame */}
      <div className={`grid grid-cols-[58%_42%] ${minHeightClass}`}>
        {/* LEFT ~58%: Seamless Studio Cyclorama (#E2E1DF light / #201F1D dark) */}
        <div
          className={`relative flex flex-col items-center justify-between border-r border-hairline bg-cyclorama ${
            variant === 'compact' ? 'px-2.5 py-3.5' : 'px-3 py-4 sm:px-5 sm:py-5'
          }`}
        >
          {/* Top Provenance / Earned Trust QA Pill */}
          <div className="flex w-full items-center justify-between gap-1.5">
            {qaStatus === 'verified' && (
              <Badge
                variant="verified"
                className={`whitespace-nowrap shadow-2xs ${
                  variant === 'compact' ? 'px-2 py-0.5 text-[10px]' : ''
                }`}
              >
                <Lock className="h-2.5 w-2.5 shrink-0 stroke-[1.9]" />
                <span>
                  {variant === 'compact'
                    ? `Locked · v${mannequinVersion}`
                    : `Identity Locked · v${mannequinVersion}`}
                </span>
              </Badge>
            )}
            {qaStatus === 'pending' && (
              <Badge variant="neutral" className="whitespace-nowrap">
                <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-bronze" />
                <span>Render Pending</span>
              </Badge>
            )}
            {qaStatus === 'manual_bridge' && (
              <Badge variant="neutral" className="whitespace-nowrap">
                <span>Studio Bridge · v{mannequinVersion}</span>
              </Badge>
            )}
            {(qaStatus === 'identity_drift' || qaStatus === 'color_mismatch') && (
              <Badge variant="drift" className="whitespace-nowrap">
                <AlertTriangle className="h-3 w-3 shrink-0 stroke-[1.75]" />
                <span>
                  {qaStatus === 'identity_drift' ? 'Identity Drift' : 'Color Mismatch'}
                </span>
              </Badge>
            )}

            {occasion && (
              <span className="hidden max-w-[115px] truncate whitespace-nowrap rounded-full border border-hairline bg-surface/85 px-2 py-0.5 text-[10px] font-medium tracking-[0.05em] text-secondary uppercase backdrop-blur-xs sm:inline-block">
                {occasion}
              </span>
            )}
          </div>

          {/* Full-Body Mannequin Stage — Strict `object-contain` so head & shoes NEVER crop */}
          <div className="relative my-auto flex h-full max-h-[470px] w-full items-center justify-center py-1.5">
            {qaStatus === 'pending' ? (
              <div
                className="flex h-[390px] w-[150px] flex-col items-center justify-center rounded-[10px] border border-hairline/70 bg-studio-well/80 animate-pulse"
                aria-label="Rendering outfit on mannequin"
              >
                <span className="text-[11px] font-medium tracking-[0.08em] text-caption uppercase">
                  Composing Look...
                </span>
              </div>
            ) : mannequinImageUrl ? (
              <img
                src={mannequinImageUrl}
                alt={`${uppercaseFirstName} full-body outfit look`}
                className="h-full max-h-[460px] w-full object-contain object-center select-none"
                loading="lazy"
              />
            ) : (
              <StudioMannequinFigure
                gender={gender}
                outerwearHex={outerwearHex}
                topHex={topHex}
                bottomHex={bottomHex}
                shoeHex={shoeHex}
                className="h-[380px] sm:h-[430px] w-auto text-ink"
              />
            )}
          </div>

          {/* Subtle Provenance Micro-Caption */}
          <div className="flex w-full items-center justify-between text-[10.5px] tracking-[0.04em] text-caption">
            <span>
              {ownedCount} Owned{urlCount > 0 ? ` · ${urlCount} Store URL` : ''}
            </span>
            <span className="tabular-nums">4:5 Studio</span>
          </div>
        </div>

        {/* RIGHT ~42%: Surface Breakdown Panel (#FFFFFF light / #1B1A18 dark) */}
        <div className="flex flex-col justify-between bg-surface px-2.5 py-4 sm:px-4 sm:py-5">
          {/* Bold Centered Uppercase First Name */}
          <header className="border-b border-hairline pb-3 text-center">
            <h3 className="outfit-card-owner-title truncate text-ink text-[16px] sm:text-[20px]">
              {uppercaseFirstName}
            </h3>
          </header>

          {/* Vertical Hairline-Framed Flat-Lay Garment Stack */}
          <div className="my-3 flex flex-1 flex-col justify-center gap-2.5">
            {pieces.slice(0, 5).map((piece) => (
              <div
                key={piece.id}
                className="flex flex-col items-center rounded-[8px] border border-hairline bg-studio-well/65 px-2 py-2 transition-studio hover:border-ink/25"
              >
                <div className="relative flex h-12 w-full items-center justify-center sm:h-14">
                  {piece.imageUrl ? (
                    <img
                      src={piece.imageUrl}
                      alt={piece.displayLabel}
                      className="h-full w-full object-contain"
                      loading="lazy"
                    />
                  ) : (
                    <StudioGarmentSvg
                      category={piece.slot}
                      accentHex={piece.dominantHex}
                      className="h-11 w-11 text-ink sm:h-12 sm:w-12"
                    />
                  )}

                  {/* Source / Price Micro-Indicator */}
                  {piece.slotSource === 'url' ? (
                    <span className="tabular-nums absolute top-0 right-0 rounded-full border border-hairline bg-surface px-1.5 py-0.2 text-[9.5px] font-semibold text-ink">
                      {piece.pixPrice ? formatBrl(piece.pixPrice) : piece.storeName || 'URL'}
                    </span>
                  ) : (
                    <span
                      className="absolute top-0.5 right-0.5 h-1.5 w-1.5 rounded-full bg-sage"
                      title="In Wardrobe"
                    />
                  )}
                </div>

                {/* Centered Uppercase Garment Micro-Label */}
                <span className="garment-micro-label mt-1.5 line-clamp-1 text-center text-secondary">
                  {piece.displayLabel}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Optional Reason Line & Action Bar (Homepage Trio / Lookbook Cards) */}
      {(reasonLine || showFooterActions) && (
        <footer className="flex flex-col gap-2.5 border-t border-hairline bg-surface px-4 py-3">
          {reasonLine && (
            <p className="text-[13px] leading-snug text-secondary">{reasonLine}</p>
          )}

          {showFooterActions && (
            <div className="flex items-center justify-between gap-2 pt-0.5">
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={onOpen}
                  className="inline-flex h-8 items-center gap-1.5 rounded-[8px] border border-hairline bg-surface px-2.5 text-xs font-medium text-ink transition-studio hover:bg-studio-well"
                >
                  <ExternalLink className="h-3.5 w-3.5 stroke-[1.5]" />
                  <span>Open</span>
                </button>
                <button
                  type="button"
                  onClick={onCustomize}
                  className="inline-flex h-8 items-center gap-1.5 rounded-[8px] border border-hairline bg-surface px-2.5 text-xs font-medium text-secondary transition-studio hover:bg-studio-well hover:text-ink"
                >
                  <SlidersHorizontal className="h-3.5 w-3.5 stroke-[1.5]" />
                  <span>Customize</span>
                </button>
              </div>

              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={onDownload}
                  aria-label="Download Outfit PNG"
                  title="Download PNG"
                  className="inline-flex h-8 w-8 items-center justify-center rounded-[8px] text-secondary transition-studio hover:bg-studio-well hover:text-ink"
                >
                  <Download className="h-3.5 w-3.5 stroke-[1.5]" />
                </button>
                <button
                  type="button"
                  onClick={onShare}
                  aria-label="Share Outfit Card"
                  title="Share Outfit"
                  className="inline-flex h-8 w-8 items-center justify-center rounded-[8px] text-secondary transition-studio hover:bg-studio-well hover:text-ink"
                >
                  <Share2 className="h-3.5 w-3.5 stroke-[1.5]" />
                </button>
              </div>
            </div>
          )}
        </footer>
      )}
    </article>
  )
}
