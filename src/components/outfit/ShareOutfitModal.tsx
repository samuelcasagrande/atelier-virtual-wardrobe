import { useEffect, useState } from 'react'
import { Check, Copy, Download, Loader2, Share2, X } from 'lucide-react'
import { useTheme } from '@/contexts/ThemeContext'
import {
  renderOutfitCardPng,
  type ExportCardFormat,
  type OutfitExportInput,
} from '@/lib/outfitPngExport'
import { extractFirstName } from '@/lib/formatters'
import { Button } from '@/components/ui/Button'

interface ShareOutfitModalProps {
  open: boolean
  onClose: () => void
  exportInput: Omit<OutfitExportInput, 'format' | 'theme'>
}

const FORMAT_TABS: Array<{
  value: ExportCardFormat
  label: string
  dims: string
}> = [
  { value: 'editorial_4x5', label: 'Editorial 4:5', dims: '1080×1350' },
  { value: 'story_9x16', label: 'Social Story 9:16', dims: '1080×1920' },
  { value: 'spec_sheet', label: 'Spec Sheet', dims: 'With R$ Prices' },
]

export function ShareOutfitModal({
  open,
  onClose,
  exportInput,
}: ShareOutfitModalProps) {
  const { theme } = useTheme()
  const [format, setFormat] = useState<ExportCardFormat>('editorial_4x5')
  const [pngBlob, setPngBlob] = useState<Blob | null>(null)
  const [previewUrl, setPreviewUrl] = useState<string | null>(null)
  const [isRendering, setIsRendering] = useState(false)
  const [copiedState, setCopiedState] = useState(false)
  const [statusMessage, setStatusMessage] = useState<string | null>(null)

  useEffect(() => {
    if (!open) return
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', handleEsc)
    return () => window.removeEventListener('keydown', handleEsc)
  }, [open, onClose])

  useEffect(() => {
    if (!open) return
    let active = true
    let objectUrl: string | null = null

    async function compose() {
      setIsRendering(true)
      setStatusMessage(null)
      try {
        const blob = await renderOutfitCardPng({
          ...exportInput,
          format,
          theme,
        })
        if (!active) return
        setPngBlob(blob)
        objectUrl = URL.createObjectURL(blob)
        setPreviewUrl(objectUrl)
      } catch (err) {
        if (active) {
          setStatusMessage(
            err instanceof Error ? err.message : 'Failed to compose PNG export.'
          )
        }
      } finally {
        if (active) setIsRendering(false)
      }
    }

    void compose()

    return () => {
      active = false
      if (objectUrl) URL.revokeObjectURL(objectUrl)
    }
  }, [open, format, theme, exportInput])

  if (!open) return null

  const safeSlug = extractFirstName(exportInput.ownerName).toLowerCase()
  const fileName = `atelier-${safeSlug}-${format}.png`

  const handleCopyImage = async () => {
    if (!pngBlob) return
    setStatusMessage(null)
    try {
      if (
        typeof navigator.clipboard?.write === 'function' &&
        typeof ClipboardItem !== 'undefined'
      ) {
        await navigator.clipboard.write([new ClipboardItem({ 'image/png': pngBlob })])
        setCopiedState(true)
        setStatusMessage('PNG copied to clipboard—paste directly into WhatsApp Web or DMs.')
        setTimeout(() => setCopiedState(false), 2400)
      } else {
        setStatusMessage(
          'Your browser restricts image clipboard copy. Use Download PNG instead.'
        )
      }
    } catch {
      setStatusMessage(
        'Clipboard permission was denied. Use Download PNG below instead.'
      )
    }
  }

  const handleDownload = () => {
    if (!previewUrl) return
    const link = document.createElement('a')
    link.href = previewUrl
    link.download = fileName
    document.body.appendChild(link)
    link.click()
    link.remove()
  }

  const handleNativeShare = async () => {
    if (!pngBlob) return
    const file = new File([pngBlob], fileName, { type: 'image/png' })
    if (
      typeof navigator.share === 'function' &&
      (!navigator.canShare || navigator.canShare({ files: [file] }))
    ) {
      try {
        await navigator.share({
          files: [file],
          title: `ATELIER — ${extractFirstName(exportInput.ownerName)}`,
          text: exportInput.reasonLine || 'Styled in ATELIER Virtual Styling Studio',
        })
      } catch {
        // User dismissed share sheet
      }
    } else {
      setStatusMessage(
        'Native file sharing is unavailable on this desktop browser—use Copy Image or Download PNG.'
      )
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-ink/45 p-4 backdrop-blur-xs"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Share and Export Editorial Outfit Card"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="transition-panel flex max-h-[92dvh] w-full max-w-2xl flex-col overflow-hidden rounded-[12px] border border-hairline bg-surface shadow-2xl"
      >
        {/* Header */}
        <header className="flex items-center justify-between gap-3 border-b border-hairline px-6 py-4">
          <div>
            <p className="text-[10.5px] font-semibold tracking-[0.12em] text-caption uppercase">
              Studio Export Engine
            </p>
            <h2 className="font-editorial text-[26px] leading-tight text-ink">
              Share &amp; Export Outfit Card
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close Share Modal"
            className="inline-flex h-9 w-9 items-center justify-center rounded-[8px] border border-hairline bg-canvas text-secondary transition-studio hover:text-ink"
          >
            <X className="h-4 w-4 stroke-[1.6]" />
          </button>
        </header>

        {/* Format Selector */}
        <div className="border-b border-hairline bg-canvas/60 px-6 py-3">
          <div className="grid grid-cols-3 gap-2">
            {FORMAT_TABS.map((tab) => {
              const active = format === tab.value
              return (
                <button
                  key={tab.value}
                  type="button"
                  onClick={() => setFormat(tab.value)}
                  className={`flex flex-col items-center rounded-[8px] border px-3 py-2 text-center transition-studio ${
                    active
                      ? 'border-ink bg-ink text-on-ink'
                      : 'border-hairline bg-surface text-secondary hover:text-ink'
                  }`}
                >
                  <span className="text-xs font-semibold">{tab.label}</span>
                  <span
                    className={`tabular-nums text-[10px] ${
                      active ? 'opacity-80' : 'text-caption'
                    }`}
                  >
                    {tab.dims}
                  </span>
                </button>
              )
            })}
          </div>
        </div>

        {/* Rendered PNG Preview */}
        <div className="flex flex-1 items-center justify-center overflow-auto bg-studio-well/65 p-6">
          {isRendering ? (
            <div className="flex flex-col items-center gap-2.5 py-16">
              <Loader2 className="h-5 w-5 animate-spin text-bronze" />
              <span className="text-xs text-secondary">
                Compositing high-DPI studio PNG...
              </span>
            </div>
          ) : previewUrl ? (
            <img
              src={previewUrl}
              alt="Rendered PNG preview"
              className="max-h-[440px] w-auto rounded-[8px] border border-hairline shadow-md"
            />
          ) : (
            <p className="text-xs text-caption">Preview unavailable.</p>
          )}
        </div>

        {/* Output Actions */}
        <footer className="space-y-3 border-t border-hairline bg-surface px-6 py-4">
          {statusMessage && (
            <p className="text-center text-xs text-secondary">{statusMessage}</p>
          )}

          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
            <Button
              type="button"
              variant="primary"
              size="md"
              disabled={!pngBlob || isRendering}
              onClick={() => void handleCopyImage()}
            >
              {copiedState ? (
                <Check className="h-4 w-4 stroke-[2]" />
              ) : (
                <Copy className="h-4 w-4 stroke-[1.6]" />
              )}
              <span>{copiedState ? 'Copied PNG' : 'Copy Image'}</span>
            </Button>

            <Button
              type="button"
              variant="secondary"
              size="md"
              disabled={!previewUrl || isRendering}
              onClick={handleDownload}
            >
              <Download className="h-4 w-4 stroke-[1.6]" />
              <span>Download PNG</span>
            </Button>

            <Button
              type="button"
              variant="secondary"
              size="md"
              disabled={!pngBlob || isRendering}
              onClick={() => void handleNativeShare()}
            >
              <Share2 className="h-4 w-4 stroke-[1.6]" />
              <span>Share via Device...</span>
            </Button>
          </div>
        </footer>
      </div>
    </div>
  )
}
