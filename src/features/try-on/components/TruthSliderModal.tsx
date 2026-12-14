import { useEffect, useState } from 'react'
import { Lock, MoveHorizontal, X } from 'lucide-react'
import { Badge } from '@/components/ui/Badge'

interface TruthSliderModalProps {
  open: boolean
  onClose: () => void
  beforeImageUrl: string | null
  afterImageUrl: string | null
  mannequinVersion: number
  title: string
}

/**
 * Full-screen Maximize Viewer with interactive Before/After Truth Slider
 * comparing the locked base Mannequin (`Before`) against the generated
 * Virtual Try-On (`After`) to verify zero facial or proportion drift.
 */
export function TruthSliderModal({
  open,
  onClose,
  beforeImageUrl,
  afterImageUrl,
  mannequinVersion,
  title,
}: TruthSliderModalProps) {
  const [sliderPercent, setSliderPercent] = useState(50)

  useEffect(() => {
    if (!open) return
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', handleEsc)
    return () => window.removeEventListener('keydown', handleEsc)
  }, [open, onClose])

  if (!open) return null

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col bg-canvas/96 p-4 backdrop-blur-md sm:p-8"
      role="dialog"
      aria-modal="true"
      aria-label="Maximize Viewer with Before and After Truth Slider"
    >
      {/* Top Bar */}
      <header className="mx-auto flex w-full max-w-4xl items-center justify-between gap-4 pb-4">
        <div className="flex flex-wrap items-center gap-2.5">
          <h2 className="font-editorial text-[26px] leading-tight text-ink">
            {title}
          </h2>
          <Badge variant="verified">
            <Lock className="h-3 w-3 stroke-[1.75]" />
            <span>Identity Truth Slider · Mannequin v{mannequinVersion}</span>
          </Badge>
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label="Close Truth Slider Viewer"
          className="inline-flex h-10 w-10 items-center justify-center rounded-[8px] border border-hairline bg-surface text-secondary transition-studio hover:text-ink"
        >
          <X className="h-5 w-5 stroke-[1.6]" />
        </button>
      </header>

      {/* Center Interactive Comparison Canvas */}
      <div className="mx-auto flex w-full max-w-4xl flex-1 flex-col items-center justify-center gap-4 overflow-hidden">
        <div className="relative flex h-full max-h-[74dvh] w-full max-w-[540px] items-center justify-center overflow-hidden rounded-[12px] border border-hairline bg-cyclorama shadow-2xl select-none">
          {/* AFTER (Full Virtual Try-On Render) */}
          {afterImageUrl ? (
            <img
              src={afterImageUrl}
              alt="After: Virtual Try-On Render"
              className="h-full w-full object-contain"
              draggable={false}
            />
          ) : (
            <span className="text-xs text-caption">No try-on render available</span>
          )}

          {/* BEFORE (Approved Base Mannequin clipped by sliderPercent) */}
          {beforeImageUrl && (
            <div
              className="pointer-events-none absolute inset-0 overflow-hidden"
              style={{ clipPath: `inset(0 ${100 - sliderPercent}% 0 0)` }}
            >
              <img
                src={beforeImageUrl}
                alt={`Before: Approved Mannequin v${mannequinVersion}`}
                className="h-full w-full object-contain"
                draggable={false}
              />
            </div>
          )}

          {/* Hairline Split Handle */}
          {beforeImageUrl && afterImageUrl && (
            <div
              className="pointer-events-none absolute inset-y-0 w-0.5 bg-bronze shadow"
              style={{ left: `${sliderPercent}%` }}
            >
              <div className="absolute top-1/2 left-1/2 flex h-9 w-9 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border border-hairline bg-surface text-ink shadow-md">
                <MoveHorizontal className="h-4 w-4 stroke-[1.75]" />
              </div>
            </div>
          )}

          {/* Corner Labels */}
          <span className="pointer-events-none absolute top-3 left-3 rounded-full border border-hairline bg-surface/90 px-2.5 py-1 text-[10.5px] font-semibold tracking-[0.06em] text-ink uppercase backdrop-blur-xs">
            Before · Mannequin v{mannequinVersion}
          </span>
          <span className="pointer-events-none absolute top-3 right-3 rounded-full border border-hairline bg-surface/90 px-2.5 py-1 text-[10.5px] font-semibold tracking-[0.06em] text-ink uppercase backdrop-blur-xs">
            After · Virtual Try-On
          </span>
        </div>

        {/* Accessible Range Scrub Control */}
        {beforeImageUrl && afterImageUrl && (
          <div className="flex w-full max-w-[540px] items-center gap-3">
            <span className="text-xs font-medium text-secondary">Before</span>
            <input
              type="range"
              min={0}
              max={100}
              value={sliderPercent}
              onChange={(e) => setSliderPercent(Number(e.target.value))}
              aria-label="Compare base mannequin and virtual try-on render"
              className="flex-1 accent-[#9B7B56]"
            />
            <span className="text-xs font-medium text-secondary">After</span>
          </div>
        )}
      </div>
    </div>
  )
}
