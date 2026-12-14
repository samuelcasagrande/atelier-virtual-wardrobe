import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Check,
  Clock,
  ExternalLink,
  Loader2,
  Pencil,
  Plus,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react'
import type { LaundryStatus, WardrobeItemRow } from '@/types/database'
import { formatBrl } from '@/lib/formatters'
import { StudioGarmentSvg } from '@/components/outfit/StudioGarmentSvg'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'

interface WardrobeItemDrawerProps {
  item: WardrobeItemRow | null
  signedUrlMap: Record<string, string>
  onClose: () => void
  onUpdateLaundry: (id: string, status: LaundryStatus) => Promise<void>
  onLogWear: (item: WardrobeItemRow) => Promise<void>
  onDelete: (item: WardrobeItemRow) => Promise<void>
  isUpdatingLaundry: boolean
  isDeleting: boolean
}

const LAUNDRY_OPTIONS: Array<{
  value: LaundryStatus
  label: string
  hint: string
}> = [
  { value: 'clean', label: 'Clean', hint: 'Ready for Daily Trio' },
  { value: 'laundry', label: 'Laundry', hint: 'Excluded from suggestions' },
  { value: 'drying', label: 'Drying', hint: 'Excluded (~18h Curitiba dry)' },
  { value: 'repair', label: 'Repair', hint: 'Paused for tailoring/care' },
]

export function WardrobeItemDrawer({
  item,
  signedUrlMap,
  onClose,
  onUpdateLaundry,
  onLogWear,
  onDelete,
  isUpdatingLaundry,
  isDeleting,
}: WardrobeItemDrawerProps) {
  const navigate = useNavigate()
  const [imageMode, setImageMode] = useState<'flatlay' | 'original'>('flatlay')
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [isLoggingWear, setIsLoggingWear] = useState(false)

  useEffect(() => {
    setImageMode(item?.flatlay_image_path ? 'flatlay' : 'original')
    setConfirmDelete(false)
  }, [item?.id, item?.flatlay_image_path])

  useEffect(() => {
    if (!item) return
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [item, onClose])

  if (!item) return null

  const flatlayUrl = item.flatlay_image_path
    ? signedUrlMap[item.flatlay_image_path] ?? null
    : null
  const originalUrl = item.original_image_path
    ? signedUrlMap[item.original_image_path] ?? null
    : null
  const displayedUrl =
    imageMode === 'flatlay' ? flatlayUrl || originalUrl : originalUrl || flatlayUrl

  const wearCount = item.wear_count ?? 0
  const costPerWear =
    item.price_paid && wearCount > 0 ? item.price_paid / wearCount : null
  const currentStatus: LaundryStatus =
    (item.laundry_status as LaundryStatus | null) ?? 'clean'

  const dryingReadyLabel = item.drying_ready_at
    ? new Date(item.drying_ready_at).toLocaleString('pt-BR', {
        weekday: 'short',
        hour: '2-digit',
        minute: '2-digit',
      })
    : null

  const handleWearClick = async () => {
    setIsLoggingWear(true)
    try {
      await onLogWear(item)
    } finally {
      setIsLoggingWear(false)
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-ink/35 backdrop-blur-[2px]"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={`${item.name} wardrobe detail`}
    >
      <aside
        onClick={(e) => e.stopPropagation()}
        className="transition-panel flex h-full w-full max-w-[460px] flex-col border-l border-hairline bg-surface shadow-2xl"
      >
        {/* Header */}
        <header className="flex items-center justify-between gap-3 border-b border-hairline px-6 py-4">
          <div className="min-w-0">
            <p className="text-[10.5px] font-semibold tracking-[0.12em] text-caption uppercase">
              {item.category}
              {item.subcategory ? ` · ${item.subcategory}` : ''}
            </p>
            <h2 className="truncate text-base font-semibold text-ink">{item.name}</h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close item detail drawer"
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-[8px] border border-hairline bg-canvas text-secondary transition-studio hover:text-ink"
          >
            <X className="h-4 w-4 stroke-[1.6]" />
          </button>
        </header>

        {/* Scrollable Content */}
        <div className="flex-1 space-y-6 overflow-y-auto p-6">
          {/* Studio Image Preview + Flat-Lay / Original Toggle */}
          <div className="space-y-2.5">
            <div className="relative flex aspect-square w-full items-center justify-center overflow-hidden rounded-[12px] border border-hairline bg-studio-well p-6">
              {displayedUrl ? (
                <img
                  src={displayedUrl}
                  alt={item.name}
                  className="h-full w-full object-contain"
                />
              ) : (
                <StudioGarmentSvg
                  category={item.category}
                  accentHex={item.dominant_hex ?? undefined}
                  className="h-32 w-32 text-ink"
                />
              )}

              <div className="absolute top-3 left-3 flex flex-wrap gap-1.5">
                {currentStatus === 'clean' ? (
                  <Badge variant="verified">In Wardrobe · Clean</Badge>
                ) : (
                  <Badge variant="neutral" className="capitalize">
                    {currentStatus}
                  </Badge>
                )}
              </div>

              {item.flatlay_image_path && item.flatlay_color_verified && (
                <div className="absolute bottom-3 left-3">
                  <Badge variant="verified" className="text-[10px]">
                    <Check className="h-2.5 w-2.5 stroke-[2.2]" />
                    <span>Color Verified</span>
                  </Badge>
                </div>
              )}
            </div>

            {flatlayUrl && originalUrl && (
              <div className="grid grid-cols-2 rounded-[8px] border border-hairline bg-canvas p-1 text-xs font-medium">
                <button
                  type="button"
                  onClick={() => setImageMode('flatlay')}
                  className={`h-8 rounded-[6px] transition-studio ${
                    imageMode === 'flatlay'
                      ? 'bg-surface font-semibold text-ink shadow-2xs'
                      : 'text-secondary hover:text-ink'
                  }`}
                >
                  Studio Flat-Lay
                </button>
                <button
                  type="button"
                  onClick={() => setImageMode('original')}
                  className={`h-8 rounded-[6px] transition-studio ${
                    imageMode === 'original'
                      ? 'bg-surface font-semibold text-ink shadow-2xs'
                      : 'text-secondary hover:text-ink'
                  }`}
                >
                  Original Photo
                </button>
              </div>
            )}
          </div>

          {/* 1-Tap Laundry / Drying / Clean Status Switcher */}
          <div className="space-y-2.5 rounded-[12px] border border-hairline bg-canvas/70 p-4">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold tracking-[0.08em] text-caption uppercase">
                Availability &amp; Care Status
              </span>
              {isUpdatingLaundry && (
                <Loader2 className="h-3.5 w-3.5 animate-spin text-bronze" />
              )}
            </div>

            <div className="grid grid-cols-4 gap-1.5">
              {LAUNDRY_OPTIONS.map((opt) => {
                const active = currentStatus === opt.value
                return (
                  <button
                    key={opt.value}
                    type="button"
                    disabled={isUpdatingLaundry}
                    onClick={() => void onUpdateLaundry(item.id, opt.value)}
                    className={`h-9 rounded-[8px] border text-xs font-semibold transition-studio ${
                      active
                        ? opt.value === 'clean'
                          ? 'border-sage bg-sage text-on-sage'
                          : 'border-ink bg-ink text-on-ink'
                        : 'border-hairline bg-surface text-secondary hover:text-ink'
                    }`}
                  >
                    {opt.label}
                  </button>
                )
              })}
            </div>

            {currentStatus === 'drying' && dryingReadyLabel && (
              <p className="tabular-nums flex items-center gap-1.5 text-[11.5px] text-secondary">
                <Clock className="h-3.5 w-3.5 stroke-[1.6]" />
                <span>
                  Excluded from Daily Trio — estimated dry by{' '}
                  <strong className="text-ink">{dryingReadyLabel}</strong>
                </span>
              </p>
            )}
            {currentStatus === 'laundry' && (
              <p className="text-[11.5px] text-secondary">
                Temporarily excluded from Curitiba Daily Trio recommendations until marked Clean.
              </p>
            )}
          </div>

          {/* Tabular Metrics: Wears, Price Paid, Cost Per Wear */}
          <div className="grid grid-cols-3 gap-2.5">
            <div className="rounded-[10px] border border-hairline bg-canvas/60 p-3">
              <p className="text-[10px] font-semibold tracking-[0.08em] text-caption uppercase">
                Wears
              </p>
              <p className="tabular-nums mt-1 text-base font-bold text-ink">
                {wearCount}
              </p>
            </div>
            <div className="rounded-[10px] border border-hairline bg-canvas/60 p-3">
              <p className="text-[10px] font-semibold tracking-[0.08em] text-caption uppercase">
                Price Paid
              </p>
              <p className="tabular-nums mt-1 text-sm font-bold text-ink">
                {formatBrl(item.price_paid)}
              </p>
            </div>
            <div className="rounded-[10px] border border-hairline bg-canvas/60 p-3">
              <p className="text-[10px] font-semibold tracking-[0.08em] text-caption uppercase">
                Cost / Wear
              </p>
              <p className="tabular-nums mt-1 text-sm font-bold text-ink">
                {costPerWear ? formatBrl(costPerWear) : '—'}
              </p>
            </div>
          </div>

          {/* Structured Specification Table */}
          <dl className="divide-y divide-hairline rounded-[12px] border border-hairline bg-canvas/50 text-xs">
            <div className="flex items-center justify-between px-4 py-2.5">
              <dt className="text-caption">Brand / Store</dt>
              <dd className="font-medium text-ink">
                {[item.brand, item.store_name].filter(Boolean).join(' · ') || '—'}
              </dd>
            </div>
            <div className="flex items-center justify-between px-4 py-2.5">
              <dt className="text-caption">BR Size</dt>
              <dd className="tabular-nums font-semibold text-ink">
                {item.size || '—'}
              </dd>
            </div>
            <div className="flex items-center justify-between px-4 py-2.5">
              <dt className="text-caption">Color &amp; Hex</dt>
              <dd className="flex items-center gap-2 font-medium text-ink">
                {item.dominant_hex && (
                  <span
                    style={{ backgroundColor: item.dominant_hex }}
                    className="h-3.5 w-3.5 rounded-full border border-hairline"
                  />
                )}
                <span>{item.color_name || '—'}</span>
                {item.dominant_hex && (
                  <code className="tabular-nums text-[10.5px] text-caption">
                    {item.dominant_hex}
                  </code>
                )}
              </dd>
            </div>
            {item.fabric_notes && (
              <div className="flex items-start justify-between gap-4 px-4 py-2.5">
                <dt className="shrink-0 text-caption">Fabric</dt>
                <dd className="text-right text-ink">{item.fabric_notes}</dd>
              </div>
            )}
            <div className="flex items-center justify-between gap-4 px-4 py-2.5">
              <dt className="shrink-0 text-caption">Weather</dt>
              <dd className="flex flex-wrap justify-end gap-1">
                {(item.weather_tags ?? ['mild']).map((tag) => (
                  <span
                    key={tag}
                    className="rounded-full border border-hairline bg-surface px-2 py-0.5 text-[10.5px] capitalize text-secondary"
                  >
                    {tag}
                  </span>
                ))}
              </dd>
            </div>
            {item.product_url && (
              <div className="flex items-center justify-between px-4 py-2.5">
                <dt className="text-caption">Store Link</dt>
                <dd>
                  <a
                    href={item.product_url}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 font-medium text-ink underline decoration-hairline underline-offset-2 hover:decoration-ink"
                  >
                    <span>Open Product Page</span>
                    <ExternalLink className="h-3 w-3 stroke-[1.6]" />
                  </a>
                </dd>
              </div>
            )}
          </dl>

          {/* Delete Confirmation */}
          {confirmDelete && (
            <div className="space-y-3 rounded-[10px] border border-drift/30 bg-drift-tint p-4">
              <p className="text-xs font-semibold text-drift">
                Permanently remove &ldquo;{item.name}&rdquo; and delete its private photos?
              </p>
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="danger"
                  size="sm"
                  disabled={isDeleting}
                  onClick={() => void onDelete(item)}
                >
                  {isDeleting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  <span>Yes, Delete Permanently</span>
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={() => setConfirmDelete(false)}
                >
                  Cancel
                </Button>
              </div>
            </div>
          )}
        </div>

        {/* Sticky Drawer Footer Actions */}
        <footer className="flex flex-wrap items-center justify-between gap-2 border-t border-hairline bg-surface px-6 py-4">
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              disabled={isLoggingWear}
              onClick={() => void handleWearClick()}
            >
              {isLoggingWear ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Plus className="h-3.5 w-3.5 stroke-[1.75]" />
              )}
              <span>Log Wear</span>
            </Button>

            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => {
                onClose()
                navigate(`/wardrobe/${item.id}/edit`)
              }}
            >
              <Pencil className="h-3.5 w-3.5 stroke-[1.6]" />
              <span>Edit</span>
            </Button>

            <button
              type="button"
              onClick={() => setConfirmDelete(true)}
              aria-label="Delete item"
              className="inline-flex h-8 w-8 items-center justify-center rounded-[8px] text-caption transition-studio hover:bg-drift-tint hover:text-drift"
            >
              <Trash2 className="h-3.5 w-3.5 stroke-[1.6]" />
            </button>
          </div>

          <Button
            type="button"
            variant="ai"
            size="sm"
            onClick={() => {
              onClose()
              navigate(`/try-on?wardrobe_item=${item.id}`)
            }}
          >
            <Sparkles className="h-3.5 w-3.5 stroke-[1.75]" />
            <span>Style in Try-On</span>
          </Button>
        </footer>
      </aside>
    </div>
  )
}
