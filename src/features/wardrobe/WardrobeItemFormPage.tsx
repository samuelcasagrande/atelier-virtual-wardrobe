import { useEffect, useRef, useState } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import {
  AlertCircle,
  ArrowLeft,
  Check,
  ClipboardPaste,
  Copy,
  Link2,
  Loader2,
  Save,
  Sparkles,
  Tag,
  Upload,
} from 'lucide-react'
import { useAuth } from '@/contexts/AuthContext'
import { useWardrobe, type ExtractedProductData } from '@/hooks/useWardrobe'
import { usePrivateSignedUrls } from '@/hooks/usePrivateSignedUrls'
import { parseProfileDefaultSizes } from '@/features/onboarding/utils/sizingPresets'
import { formatFileSize } from '@/lib/imageCompression'
import { StudioGarmentSvg } from '@/components/outfit/StudioGarmentSvg'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import type {
  GarmentCategory,
  GenderPreset,
  LaundryStatus,
  SizingSystem,
} from '@/types/database'

const CATEGORY_OPTIONS: Array<{ value: GarmentCategory; label: string }> = [
  { value: 'outerwear', label: 'Outerwear' },
  { value: 'tops', label: 'Tops' },
  { value: 'bottoms', label: 'Bottoms' },
  { value: 'shoes', label: 'Shoes' },
  { value: 'accessories', label: 'Accessories' },
]

const WEATHER_TAG_OPTIONS = [
  { value: 'hot', label: 'Hot (25°C+)' },
  { value: 'mild', label: 'Mild (17–24°C)' },
  { value: 'cool', label: 'Cool (<17°C)' },
  { value: 'rain', label: 'Rain-Ready' },
]

const OCCASION_TAG_OPTIONS = [
  { value: 'home_office', label: 'Home Office' },
  { value: 'school_run', label: 'School Run' },
  { value: 'casual', label: 'Casual' },
  { value: 'smart_casual', label: 'Smart Casual' },
  { value: 'church', label: 'Church' },
  { value: 'family_outing', label: 'Family Outing' },
  { value: 'formal', label: 'Formal / Dinner' },
]

export function WardrobeItemFormPage() {
  const { id } = useParams<{ id: string }>()
  const [searchParams] = useSearchParams()
  const isEditing = Boolean(id)
  const navigate = useNavigate()
  const { profile } = useAuth()
  const {
    items,
    urlNonce,
    createItem,
    isCreating,
    updateItem,
    isUpdating,
    uploadGarmentImage,
    extractProductUrl,
    autoTagGarment,
    generateStudioFlatlay,
  } = useWardrobe()

  const existingItem = isEditing ? items.find((i) => i.id === id) ?? null : null

  const gender: GenderPreset = profile?.gender === 'female' ? 'female' : 'male'
  const sizingSystem: SizingSystem =
    profile?.sizing_system === 'US' || profile?.sizing_system === 'EU'
      ? profile.sizing_system
      : 'BR'
  const defaultSizes = parseProfileDefaultSizes(
    profile?.default_sizes,
    gender,
    sizingSystem
  )

  const initialCategoryParam = searchParams.get('category')
  const defaultCategory: GarmentCategory =
    initialCategoryParam === 'outerwear' ||
    initialCategoryParam === 'tops' ||
    initialCategoryParam === 'bottoms' ||
    initialCategoryParam === 'shoes' ||
    initialCategoryParam === 'accessories'
      ? initialCategoryParam
      : 'tops'

  const getDefaultSizeForCategory = (cat: GarmentCategory): string => {
    if (cat === 'bottoms') return defaultSizes.bottoms
    if (cat === 'shoes') return defaultSizes.shoes
    if (cat === 'accessories') return 'U'
    return defaultSizes.tops
  }

  // Form State
  const [name, setName] = useState('')
  const [category, setCategory] = useState<GarmentCategory>(defaultCategory)
  const [subcategory, setSubcategory] = useState('')
  const [brand, setBrand] = useState('')
  const [storeName, setStoreName] = useState('')
  const [productUrl, setProductUrl] = useState('')
  const [size, setSize] = useState(() => getDefaultSizeForCategory(defaultCategory))
  const [colorName, setColorName] = useState('')
  const [dominantHex, setDominantHex] = useState('#5A5852')
  const [pricePaid, setPricePaid] = useState('')
  const [purchaseDate, setPurchaseDate] = useState('')
  const [fabricNotes, setFabricNotes] = useState('')
  const [weatherTags, setWeatherTags] = useState<string[]>(['mild'])
  const [occasionTags, setOccasionTags] = useState<string[]>(['casual'])
  const [laundryStatus, setLaundryStatus] = useState<LaundryStatus>('clean')

  // Media & AI Studio State
  const [originalImagePath, setOriginalImagePath] = useState<string | null>(null)
  const [flatlayImagePath, setFlatlayImagePath] = useState<string | null>(null)
  const [flatlayColorVerified, setFlatlayColorVerified] = useState(true)
  const [previewMode, setPreviewMode] = useState<'flatlay' | 'original'>('original')
  const [externalPreviewUrl, setExternalPreviewUrl] = useState<string | null>(null)
  const [uploadMetaText, setUploadMetaText] = useState<string | null>(null)

  const [urlInput, setUrlInput] = useState('')
  const [isExtractingUrl, setIsExtractingUrl] = useState(false)
  const [blockedExtraction, setBlockedExtraction] =
    useState<ExtractedProductData | null>(null)
  const [extractedSuccessMsg, setExtractedSuccessMsg] = useState<string | null>(null)

  const [isUploadingPhoto, setIsUploadingPhoto] = useState(false)
  const [isAutoTagging, setIsAutoTagging] = useState(false)
  const [detectedMultiItems, setDetectedMultiItems] = useState<string[]>([])
  const [isGeneratingFlatlay, setIsGeneratingFlatlay] = useState(false)
  const [bridgePrompt, setBridgePrompt] = useState<string | null>(null)
  const [copiedBridge, setCopiedBridge] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [localUrlNonce, setLocalUrlNonce] = useState<number>(() => Date.now())

  const originalInputRef = useRef<HTMLInputElement | null>(null)
  const flatlayInputRef = useRef<HTMLInputElement | null>(null)
  const hydratedEditRef = useRef<string | null>(null)

  // Hydrate form when editing an existing item
  useEffect(() => {
    if (!existingItem || hydratedEditRef.current === existingItem.id) return
    hydratedEditRef.current = existingItem.id
    setName(existingItem.name)
    setCategory(existingItem.category)
    setSubcategory(existingItem.subcategory ?? '')
    setBrand(existingItem.brand ?? '')
    setStoreName(existingItem.store_name ?? '')
    setProductUrl(existingItem.product_url ?? '')
    setUrlInput(existingItem.product_url ?? '')
    setSize(existingItem.size ?? '')
    setColorName(existingItem.color_name ?? '')
    setDominantHex(existingItem.dominant_hex ?? '#5A5852')
    setPricePaid(
      existingItem.price_paid !== null && existingItem.price_paid !== undefined
        ? String(existingItem.price_paid)
        : ''
    )
    setPurchaseDate(existingItem.purchase_date ?? '')
    setFabricNotes(existingItem.fabric_notes ?? '')
    setWeatherTags(
      existingItem.weather_tags?.length ? existingItem.weather_tags : ['mild']
    )
    setOccasionTags(
      existingItem.occasion_tags?.length ? existingItem.occasion_tags : ['casual']
    )
    setLaundryStatus((existingItem.laundry_status as LaundryStatus) ?? 'clean')
    setOriginalImagePath(existingItem.original_image_path)
    setFlatlayImagePath(existingItem.flatlay_image_path)
    setFlatlayColorVerified(existingItem.flatlay_color_verified ?? true)
    setPreviewMode(existingItem.flatlay_image_path ? 'flatlay' : 'original')
  }, [existingItem])

  // Global Ctrl+V screenshot paste handler (essential for HTTP 403 store fallbacks!)
  useEffect(() => {
    const handlePaste = (e: ClipboardEvent) => {
      const clipboardItems = e.clipboardData?.items
      if (!clipboardItems) return
      for (const entry of clipboardItems) {
        if (entry.type.startsWith('image/')) {
          const file = entry.getAsFile()
          if (file) {
            e.preventDefault()
            void handleUploadOriginal(file)
            return
          }
        }
      }
    }
    window.addEventListener('paste', handlePaste)
    return () => window.removeEventListener('paste', handlePaste)
  })

  const { data: signedUrls = {} } = usePrivateSignedUrls(
    'wardrobe-items',
    [originalImagePath, flatlayImagePath],
    Math.max(urlNonce, localUrlNonce)
  )

  const originalSignedUrl = originalImagePath
    ? signedUrls[originalImagePath] ?? null
    : null
  const flatlaySignedUrl = flatlayImagePath
    ? signedUrls[flatlayImagePath] ?? null
    : null
  const activePreviewUrl =
    previewMode === 'flatlay'
      ? flatlaySignedUrl || originalSignedUrl || externalPreviewUrl
      : originalSignedUrl || externalPreviewUrl || flatlaySignedUrl

  const handleCategoryChange = (nextCat: GarmentCategory) => {
    setCategory(nextCat)
    if (!isEditing) {
      setSize(getDefaultSizeForCategory(nextCat))
    }
  }

  const handleUploadOriginal = async (file: File | undefined) => {
    if (!file) return
    setErrorMessage(null)
    setIsUploadingPhoto(true)
    try {
      const { path, compression } = await uploadGarmentImage(file, 'originals')
      setOriginalImagePath(path)
      setExternalPreviewUrl(null)
      setPreviewMode('original')
      setUploadMetaText(
        `${formatFileSize(compression.compressedBytes)} · ${compression.width}×${compression.height} WebP`
      )
      setLocalUrlNonce(Date.now())
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Failed to compress or upload garment photo.'
      )
    } finally {
      setIsUploadingPhoto(false)
      if (originalInputRef.current) originalInputRef.current.value = ''
    }
  }

  const handleUploadCustomFlatlay = async (file: File | undefined) => {
    if (!file) return
    setErrorMessage(null)
    setIsUploadingPhoto(true)
    try {
      const { path } = await uploadGarmentImage(file, 'flatlays')
      setFlatlayImagePath(path)
      setFlatlayColorVerified(true)
      setPreviewMode('flatlay')
      setBridgePrompt(null)
      setLocalUrlNonce(Date.now())
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Failed to upload flat-lay image.'
      )
    } finally {
      setIsUploadingPhoto(false)
      if (flatlayInputRef.current) flatlayInputRef.current.value = ''
    }
  }

  const handleUrlAutofill = async () => {
    const trimmed = urlInput.trim()
    if (!trimmed) return
    setErrorMessage(null)
    setBlockedExtraction(null)
    setExtractedSuccessMsg(null)
    setIsExtractingUrl(true)

    try {
      const result = await extractProductUrl(trimmed)
      if (result.status === 'blocked') {
        setBlockedExtraction(result)
        setProductUrl(result.product_url || trimmed)
        if (result.store_name && !storeName) setStoreName(result.store_name)
        if (result.store_name && !brand) setBrand(result.store_name)
        return
      }
      if (result.status === 'error') {
        setErrorMessage(result.error || 'Could not inspect URL.')
        return
      }

      if (result.name) setName(result.name)
      if (result.brand) setBrand(result.brand)
      if (result.store_name) setStoreName(result.store_name)
      if (result.product_url) setProductUrl(result.product_url)
      if (result.category) handleCategoryChange(result.category)
      if (result.variant_color_name) setColorName(result.variant_color_name)
      const bestPrice = result.pix_price ?? result.card_price
      if (bestPrice) setPricePaid(String(bestPrice))
      if (result.image_url && !originalImagePath) {
        setExternalPreviewUrl(result.image_url)
      }
      setExtractedSuccessMsg(
        `Autofilled from ${result.store_name || result.domain}${
          result.variant_sku ? ` (SKU ${result.variant_sku})` : ''
        }. Upload or paste a photo to store a private copy & generate a studio flat-lay.`
      )
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Store URL extraction failed.'
      )
    } finally {
      setIsExtractingUrl(false)
    }
  }

  const handleAiAutoTag = async () => {
    if (!originalImagePath) {
      setErrorMessage('Upload or paste a garment photograph first to run AI Auto-Tagging.')
      return
    }
    setErrorMessage(null)
    setDetectedMultiItems([])
    setIsAutoTagging(true)
    try {
      const res = await autoTagGarment(originalImagePath)
      const tags = res.tags
      if (!tags) return
      if (tags.name) setName(tags.name)
      if (
        tags.category === 'outerwear' ||
        tags.category === 'tops' ||
        tags.category === 'bottoms' ||
        tags.category === 'shoes' ||
        tags.category === 'accessories'
      ) {
        handleCategoryChange(tags.category)
      }
      if (tags.subcategory) setSubcategory(tags.subcategory)
      if (tags.color_name) setColorName(tags.color_name)
      if (tags.dominant_hex && /^#[0-9a-fA-F]{6}$/.test(tags.dominant_hex)) {
        setDominantHex(tags.dominant_hex.toUpperCase())
      }
      if (tags.fabric_notes) setFabricNotes(tags.fabric_notes)
      if (Array.isArray(tags.weather_tags) && tags.weather_tags.length > 0) {
        setWeatherTags(
          tags.weather_tags.filter((t) => ['hot', 'mild', 'cool', 'rain'].includes(t))
        )
      }
      if (Array.isArray(tags.occasion_tags) && tags.occasion_tags.length > 0) {
        setOccasionTags(tags.occasion_tags.slice(0, 4))
      }
      if (Array.isArray(tags.detected_items) && tags.detected_items.length > 1) {
        setDetectedMultiItems(tags.detected_items.slice(0, 4))
      }
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'AI Auto-Tagging failed.'
      )
    } finally {
      setIsAutoTagging(false)
    }
  }

  const handleGenerateFlatlay = async () => {
    if (!originalImagePath) {
      setErrorMessage('Upload or paste an original garment photo first.')
      return
    }
    setErrorMessage(null)
    setBridgePrompt(null)
    setIsGeneratingFlatlay(true)
    try {
      const res = await generateStudioFlatlay({
        original_image_path: originalImagePath,
        category,
        color_name: colorName || undefined,
        dominant_hex: dominantHex || undefined,
        name: name || undefined,
      })

      if (res.status === 'manual_bridge') {
        setBridgePrompt(res.prompt || null)
        setErrorMessage(
          res.reason ||
            'Using $0 Manual Bridge: copy the flat-lay prompt below and upload the PNG.'
        )
        return
      }

      if (res.flatlay_image_path) {
        setFlatlayImagePath(res.flatlay_image_path)
        setFlatlayColorVerified(true)
        setPreviewMode('flatlay')
        setLocalUrlNonce(Date.now())
      }
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Studio flat-lay generation failed.'
      )
    } finally {
      setIsGeneratingFlatlay(false)
    }
  }

  const toggleTag = (
    value: string,
    list: string[],
    setter: (next: string[]) => void
  ) => {
    if (list.includes(value)) {
      if (list.length > 1) setter(list.filter((v) => v !== value))
    } else {
      setter([...list, value])
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!name.trim()) {
      setErrorMessage('Please enter a garment name.')
      return
    }
    setErrorMessage(null)

    const parsedPrice =
      pricePaid.trim() !== '' && !Number.isNaN(Number(pricePaid))
        ? Number(pricePaid)
        : null

    const payload = {
      name: name.trim(),
      category,
      subcategory: subcategory.trim() || null,
      brand: brand.trim() || null,
      store_name: storeName.trim() || null,
      product_url: productUrl.trim() || null,
      size: size.trim() || null,
      color_name: colorName.trim() || null,
      dominant_hex: dominantHex.trim() || null,
      price_paid: parsedPrice,
      purchase_date: purchaseDate || null,
      fabric_notes: fabricNotes.trim() || null,
      weather_tags: weatherTags,
      occasion_tags: occasionTags,
      laundry_status: laundryStatus,
      original_image_path: originalImagePath,
      flatlay_image_path: flatlayImagePath,
      flatlay_color_verified: flatlayColorVerified,
    }

    try {
      if (isEditing && id) {
        await updateItem({ id, patch: payload })
      } else {
        await createItem(payload)
      }
      navigate('/wardrobe')
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Could not save clothing item.'
      )
    }
  }

  const isSaving = isCreating || isUpdating

  return (
    <div className="space-y-7">
      {/* Header */}
      <header className="flex flex-wrap items-center justify-between gap-4 border-b border-hairline pb-5">
        <div>
          <button
            type="button"
            onClick={() => navigate('/wardrobe')}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-secondary transition-studio hover:text-ink"
          >
            <ArrowLeft className="h-3.5 w-3.5 stroke-[1.6]" />
            <span>Back to Digital Wardrobe</span>
          </button>
          <h1 className="font-editorial mt-2 text-[34px] leading-tight text-ink sm:text-[40px]">
            {isEditing ? `Edit ${existingItem?.name || 'Garment'}` : 'Add Clothing Item'}
          </h1>
          <p className="mt-1 text-sm text-secondary">
            Upload a photo (or press <kbd className="rounded border border-hairline bg-surface px-1.5 py-0.5 text-[11px] font-semibold text-ink">Ctrl+V</kbd> to paste a screenshot), auto-tag with Gemini Vision, and generate a crisp top-down studio flat-lay.
          </p>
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

      {/* Two-Column Catalog Studio */}
      <form
        onSubmit={(e) => void handleSubmit(e)}
        className="grid grid-cols-1 gap-8 lg:grid-cols-12"
      >
        {/* LEFT COLUMN (5 cols): Flat-Lay ⇄ Original Preview + AI Studio Actions */}
        <section className="space-y-4 lg:col-span-5">
          <div className="overflow-hidden rounded-[12px] border border-hairline bg-surface shadow-[var(--shadow-card)]">
            {/* Segmented Flat-Lay ⇄ Original Switcher */}
            <div className="flex items-center justify-between gap-2 border-b border-hairline px-4 py-3">
              <div className="inline-flex rounded-[8px] border border-hairline bg-canvas p-0.5 text-xs font-medium">
                <button
                  type="button"
                  onClick={() => setPreviewMode('flatlay')}
                  className={`h-7 rounded-[6px] px-2.5 transition-studio ${
                    previewMode === 'flatlay'
                      ? 'bg-surface font-semibold text-ink shadow-2xs'
                      : 'text-secondary hover:text-ink'
                  }`}
                >
                  Studio Flat-Lay
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewMode('original')}
                  className={`h-7 rounded-[6px] px-2.5 transition-studio ${
                    previewMode === 'original'
                      ? 'bg-surface font-semibold text-ink shadow-2xs'
                      : 'text-secondary hover:text-ink'
                  }`}
                >
                  Original Photo
                </button>
              </div>

              {flatlayImagePath && flatlayColorVerified ? (
                <Badge variant="verified" className="text-[10px]">
                  <Check className="h-2.5 w-2.5 stroke-[2.2]" />
                  <span>Color Verified</span>
                </Badge>
              ) : (
                <span className="flex items-center gap-1.5 text-[11px] text-caption">
                  <span
                    style={{ backgroundColor: dominantHex }}
                    className="h-3 w-3 rounded-full border border-hairline"
                  />
                  <code className="tabular-nums">{dominantHex}</code>
                </span>
              )}
            </div>

            {/* Square Studio Garment Well */}
            <div
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault()
                const dropped = e.dataTransfer.files?.[0]
                void handleUploadOriginal(dropped)
              }}
              className="relative flex aspect-square flex-col items-center justify-center bg-studio-well p-6"
            >
              {isUploadingPhoto || isGeneratingFlatlay ? (
                <div className="flex flex-col items-center gap-2.5 text-center">
                  <Loader2 className="h-6 w-6 animate-spin text-bronze" />
                  <span className="text-xs font-medium text-ink">
                    {isGeneratingFlatlay
                      ? 'Generating top-down Studio Flat-Lay with Gemini...'
                      : 'Compressing WebP ≤ 1200px & uploading...'}
                  </span>
                </div>
              ) : activePreviewUrl ? (
                <>
                  <img
                    src={activePreviewUrl}
                    alt={name || 'Garment preview'}
                    className="h-full w-full object-contain"
                  />
                  {uploadMetaText && previewMode === 'original' && (
                    <span className="tabular-nums absolute bottom-3 left-3 rounded-full border border-hairline bg-surface/90 px-2.5 py-0.5 text-[10px] text-secondary backdrop-blur-xs">
                      {uploadMetaText}
                    </span>
                  )}
                  {externalPreviewUrl && !originalImagePath && (
                    <span className="absolute bottom-3 left-3 rounded-full border border-hairline bg-surface/90 px-2.5 py-0.5 text-[10px] text-secondary">
                      Store preview — upload or paste screenshot to generate flat-lay
                    </span>
                  )}
                </>
              ) : (
                <button
                  type="button"
                  onClick={() => originalInputRef.current?.click()}
                  className="flex h-full w-full flex-col items-center justify-center gap-3 rounded-[10px] border border-dashed border-hairline bg-surface/50 p-6 text-center transition-studio hover:bg-surface/80"
                >
                  <StudioGarmentSvg
                    category={category}
                    accentHex={dominantHex}
                    className="h-20 w-20 text-ink/75"
                  />
                  <div className="space-y-1">
                    <p className="text-xs font-semibold text-ink">
                      Drop photo, click to upload, or press Ctrl+V
                    </p>
                    <p className="text-[11px] text-caption">
                      Auto-compressed client-side to private WebP (&le;1200px)
                    </p>
                  </div>
                </button>
              )}

              <input
                ref={originalInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={(e) => void handleUploadOriginal(e.target.files?.[0])}
                className="sr-only"
              />
              <input
                ref={flatlayInputRef}
                type="file"
                accept="image/png,image/webp,image/jpeg"
                onChange={(e) => void handleUploadCustomFlatlay(e.target.files?.[0])}
                className="sr-only"
              />
            </div>

            {/* Studio Photo Controls & Gemini AI Actions */}
            <div className="space-y-3 border-t border-hairline p-4">
              <div className="grid grid-cols-2 gap-2">
                <Button
                  type="button"
                  variant="ai"
                  size="md"
                  disabled={!originalImagePath || isAutoTagging || isGeneratingFlatlay}
                  onClick={() => void handleAiAutoTag()}
                >
                  {isAutoTagging ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Tag className="h-3.5 w-3.5 stroke-[1.75]" />
                  )}
                  <span>AI Auto-Tag</span>
                </Button>

                <Button
                  type="button"
                  variant="ai"
                  size="md"
                  disabled={!originalImagePath || isGeneratingFlatlay || isAutoTagging}
                  onClick={() => void handleGenerateFlatlay()}
                >
                  {isGeneratingFlatlay ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Sparkles className="h-3.5 w-3.5 stroke-[1.75]" />
                  )}
                  <span>Studio Flat-Lay</span>
                </Button>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => originalInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-secondary transition-studio hover:text-ink"
                >
                  <Upload className="h-3.5 w-3.5 stroke-[1.6]" />
                  <span>{originalImagePath ? 'Replace Original Photo' : 'Upload Photo'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => flatlayInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-secondary transition-studio hover:text-ink"
                >
                  <Upload className="h-3.5 w-3.5 stroke-[1.6]" />
                  <span>Upload Flat-Lay PNG</span>
                </button>
              </div>

              {detectedMultiItems.length > 1 && (
                <div className="rounded-[8px] border border-hairline bg-canvas p-3 text-xs text-secondary">
                  <strong className="text-ink">
                    Multiple garments detected in photo:
                  </strong>{' '}
                  {detectedMultiItems.join(' · ')}. Primary fields were filled for the main garment.
                </div>
              )}

              {bridgePrompt && (
                <div className="space-y-2 rounded-[8px] border border-hairline bg-canvas p-3">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-semibold text-ink">
                      $0 Manual Bridge Flat-Lay Prompt
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        void navigator.clipboard.writeText(bridgePrompt)
                        setCopiedBridge(true)
                        setTimeout(() => setCopiedBridge(false), 2000)
                      }}
                      className="inline-flex items-center gap-1 text-[11px] font-medium text-ink"
                    >
                      {copiedBridge ? (
                        <Check className="h-3 w-3 text-sage" />
                      ) : (
                        <Copy className="h-3 w-3" />
                      )}
                      <span>{copiedBridge ? 'Copied' : 'Copy'}</span>
                    </button>
                  </div>
                  <pre className="max-h-24 overflow-y-auto text-[10.5px] whitespace-pre-wrap text-secondary">
                    {bridgePrompt}
                  </pre>
                </div>
              )}
            </div>
          </div>
        </section>

        {/* RIGHT COLUMN (7 cols): URL Autofill + Structured Catalog Form */}
        <section className="space-y-6 lg:col-span-7">
          {/* Store URL Autofill Card (Layer 1 JSON-LD / Layer 2 VTEX & Renner / Layer 3 403 Fallback) */}
          <div className="space-y-3 rounded-[12px] border border-hairline bg-surface p-5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Link2 className="h-4 w-4 stroke-[1.6] text-secondary" />
                <h2 className="text-xs font-semibold tracking-[0.08em] text-caption uppercase">
                  Optional Store URL Autofill
                </h2>
              </div>
              <span className="text-[11px] text-caption">
                Renner · C&amp;A · Zara · Any Online Store
              </span>
            </div>

            <div className="flex flex-col gap-2 sm:flex-row">
              <input
                type="url"
                value={urlInput}
                onChange={(e) => setUrlInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault()
                    void handleUrlAutofill()
                  }
                }}
                placeholder="Paste product URL to autofill name, brand, color & R$ price..."
                className="h-10 flex-1 rounded-[8px] border border-hairline bg-canvas px-3 text-xs text-ink placeholder:text-caption"
              />
              <Button
                type="button"
                variant="secondary"
                size="md"
                disabled={isExtractingUrl || !urlInput.trim()}
                onClick={() => void handleUrlAutofill()}
              >
                {isExtractingUrl ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Link2 className="h-3.5 w-3.5 stroke-[1.6]" />
                )}
                <span>Autofill URL</span>
              </Button>
            </div>

            {extractedSuccessMsg && (
              <p className="flex items-center gap-1.5 text-xs text-sage">
                <Check className="h-3.5 w-3.5 shrink-0 stroke-[2]" />
                <span>{extractedSuccessMsg}</span>
              </p>
            )}

            {/* Calm Non-Happy-Path UI State: URL Import Blocked (HTTP 403 Fallback) */}
            {blockedExtraction && (
              <div className="flex items-start gap-3 rounded-[10px] border border-hairline bg-studio-well/75 p-4">
                <ClipboardPaste className="mt-0.5 h-4 w-4 shrink-0 stroke-[1.6] text-ink" />
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-xs font-semibold text-ink">
                      {blockedExtraction.store_name || 'Store'} blocked automated preview
                      {blockedExtraction.http_status
                        ? ` (HTTP ${blockedExtraction.http_status})`
                        : ''}
                    </p>
                    <Badge variant="neutral" className="text-[10px]">
                      Quick Screenshot Fallback
                    </Badge>
                  </div>
                  <p className="text-xs leading-relaxed text-secondary">
                    {blockedExtraction.message} Copy the product image or take a quick screenshot and press{' '}
                    <strong className="text-ink">Ctrl+V</strong> anywhere on this page—then click{' '}
                    <strong className="text-ink">AI Auto-Tag</strong>.
                  </p>
                </div>
              </div>
            )}
          </div>

          {/* Structured Garment Metadata Card */}
          <div className="space-y-5 rounded-[12px] border border-hairline bg-surface p-6">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1.5 sm:col-span-2">
                <label
                  htmlFor="garment-name"
                  className="block text-xs font-semibold tracking-[0.06em] text-caption uppercase"
                >
                  Garment Name *
                </label>
                <input
                  id="garment-name"
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g., Olive Cotton Twill Overshirt"
                  className="h-10 w-full rounded-[8px] border border-hairline bg-canvas px-3.5 text-sm text-ink placeholder:text-caption"
                />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="garment-category"
                  className="block text-xs font-medium text-secondary"
                >
                  Category *
                </label>
                <select
                  id="garment-category"
                  value={category}
                  onChange={(e) =>
                    handleCategoryChange(e.target.value as GarmentCategory)
                  }
                  className="h-10 w-full rounded-[8px] border border-hairline bg-canvas px-3 text-sm text-ink"
                >
                  {CATEGORY_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="garment-subcategory"
                  className="block text-xs font-medium text-secondary"
                >
                  Subcategory
                </label>
                <input
                  id="garment-subcategory"
                  type="text"
                  value={subcategory}
                  onChange={(e) => setSubcategory(e.target.value)}
                  placeholder="e.g., Overshirt, Oxford Shirt, Selvedge Jeans"
                  className="h-10 w-full rounded-[8px] border border-hairline bg-canvas px-3 text-sm text-ink placeholder:text-caption"
                />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="garment-brand"
                  className="block text-xs font-medium text-secondary"
                >
                  Brand
                </label>
                <input
                  id="garment-brand"
                  type="text"
                  value={brand}
                  onChange={(e) => setBrand(e.target.value)}
                  placeholder="e.g., Renner, Zara, Hering, Reserva"
                  className="h-10 w-full rounded-[8px] border border-hairline bg-canvas px-3 text-sm text-ink placeholder:text-caption"
                />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="garment-size"
                  className="block text-xs font-medium text-secondary"
                >
                  Size ({sizingSystem})
                </label>
                <input
                  id="garment-size"
                  type="text"
                  value={size}
                  onChange={(e) => setSize(e.target.value)}
                  placeholder="M / 40 / 41"
                  className="tabular-nums h-10 w-full rounded-[8px] border border-hairline bg-canvas px-3 text-sm text-ink placeholder:text-caption"
                />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="garment-color-name"
                  className="block text-xs font-medium text-secondary"
                >
                  Color Name
                </label>
                <input
                  id="garment-color-name"
                  type="text"
                  value={colorName}
                  onChange={(e) => setColorName(e.target.value)}
                  placeholder="e.g., Olive Moss, Stone Ivory, Charcoal"
                  className="h-10 w-full rounded-[8px] border border-hairline bg-canvas px-3 text-sm text-ink placeholder:text-caption"
                />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="garment-hex"
                  className="block text-xs font-medium text-secondary"
                >
                  Color-Truth Hex
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="color"
                    value={
                      /^#[0-9a-fA-F]{6}$/.test(dominantHex) ? dominantHex : '#5A5852'
                    }
                    onChange={(e) => setDominantHex(e.target.value.toUpperCase())}
                    aria-label="Pick garment dominant hex color"
                    className="h-10 w-11 cursor-pointer rounded-[8px] border border-hairline bg-canvas p-1"
                  />
                  <input
                    id="garment-hex"
                    type="text"
                    value={dominantHex}
                    onChange={(e) => setDominantHex(e.target.value)}
                    placeholder="#5A5852"
                    className="tabular-nums h-10 flex-1 rounded-[8px] border border-hairline bg-canvas px-3 text-sm font-mono text-ink"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="garment-price"
                  className="block text-xs font-medium text-secondary"
                >
                  Price Paid (R$)
                </label>
                <div className="relative">
                  <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-xs font-semibold text-caption">
                    R$
                  </span>
                  <input
                    id="garment-price"
                    type="number"
                    min={0}
                    step="0.01"
                    value={pricePaid}
                    onChange={(e) => setPricePaid(e.target.value)}
                    placeholder="249.90"
                    className="tabular-nums h-10 w-full rounded-[8px] border border-hairline bg-canvas pr-3 pl-9 text-sm text-ink placeholder:text-caption"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="garment-purchase-date"
                  className="block text-xs font-medium text-secondary"
                >
                  Purchase Date
                </label>
                <input
                  id="garment-purchase-date"
                  type="date"
                  value={purchaseDate}
                  onChange={(e) => setPurchaseDate(e.target.value)}
                  className="tabular-nums h-10 w-full rounded-[8px] border border-hairline bg-canvas px-3 text-sm text-ink"
                />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="garment-store"
                  className="block text-xs font-medium text-secondary"
                >
                  Store Name
                </label>
                <input
                  id="garment-store"
                  type="text"
                  value={storeName}
                  onChange={(e) => setStoreName(e.target.value)}
                  placeholder="e.g., Renner ParkShopping Barigüi"
                  className="h-10 w-full rounded-[8px] border border-hairline bg-canvas px-3 text-sm text-ink placeholder:text-caption"
                />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="garment-laundry"
                  className="block text-xs font-medium text-secondary"
                >
                  Current Care Status
                </label>
                <select
                  id="garment-laundry"
                  value={laundryStatus}
                  onChange={(e) =>
                    setLaundryStatus(e.target.value as LaundryStatus)
                  }
                  className="h-10 w-full rounded-[8px] border border-hairline bg-canvas px-3 text-sm text-ink"
                >
                  <option value="clean">Clean (Available)</option>
                  <option value="laundry">In Laundry</option>
                  <option value="drying">Drying</option>
                  <option value="repair">In Repair / Tailoring</option>
                </select>
              </div>

              <div className="space-y-1.5 sm:col-span-2">
                <label
                  htmlFor="garment-fabric"
                  className="block text-xs font-medium text-secondary"
                >
                  Fabric &amp; Texture Notes
                </label>
                <input
                  id="garment-fabric"
                  type="text"
                  value={fabricNotes}
                  onChange={(e) => setFabricNotes(e.target.value)}
                  placeholder="e.g., 100% heavy brushed cotton twill, breathable matte finish"
                  className="h-10 w-full rounded-[8px] border border-hairline bg-canvas px-3 text-sm text-ink placeholder:text-caption"
                />
              </div>
            </div>

            {/* Weather Suitability Tags */}
            <div className="space-y-2 border-t border-hairline pt-4">
              <p className="text-xs font-semibold tracking-[0.06em] text-caption uppercase">
                Curitiba Weather Suitability
              </p>
              <div className="flex flex-wrap gap-2">
                {WEATHER_TAG_OPTIONS.map((opt) => {
                  const active = weatherTags.includes(opt.value)
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() =>
                        toggleTag(opt.value, weatherTags, setWeatherTags)
                      }
                      className={`rounded-full border px-3 py-1 text-xs font-medium transition-studio ${
                        active
                          ? 'border-ink bg-ink text-on-ink'
                          : 'border-hairline bg-canvas text-secondary hover:text-ink'
                      }`}
                    >
                      {opt.label}
                    </button>
                  )
                })}
              </div>
            </div>

            {/* Occasion Tags */}
            <div className="space-y-2 border-t border-hairline pt-4">
              <p className="text-xs font-semibold tracking-[0.06em] text-caption uppercase">
                Weekly Places &amp; Occasions
              </p>
              <div className="flex flex-wrap gap-2">
                {OCCASION_TAG_OPTIONS.map((opt) => {
                  const active = occasionTags.includes(opt.value)
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() =>
                        toggleTag(opt.value, occasionTags, setOccasionTags)
                      }
                      className={`rounded-full border px-3 py-1 text-xs font-medium transition-studio ${
                        active
                          ? 'border-ink bg-ink text-on-ink'
                          : 'border-hairline bg-canvas text-secondary hover:text-ink'
                      }`}
                    >
                      {opt.label}
                    </button>
                  )
                })}
              </div>
            </div>

            {/* Submit Bar */}
            <div className="flex flex-wrap items-center justify-end gap-3 border-t border-hairline pt-5">
              <Button
                type="button"
                variant="secondary"
                size="lg"
                onClick={() => navigate('/wardrobe')}
              >
                Cancel
              </Button>
              <Button type="submit" variant="primary" size="lg" disabled={isSaving}>
                {isSaving ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Save className="h-4 w-4 stroke-[1.6]" />
                )}
                <span>{isEditing ? 'Save Garment Changes' : 'Save to Wardrobe'}</span>
              </Button>
            </div>
          </div>
        </section>
      </form>
    </div>
  )
}
