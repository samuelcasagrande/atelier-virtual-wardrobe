import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import {
  AlertCircle,
  AlertTriangle,
  Bookmark,
  Check,
  ClipboardPaste,
  Copy,
  ExternalLink,
  Link2,
  Loader2,
  RefreshCw,
  Share2,
  SlidersHorizontal,
  Sparkles,
  Upload,
} from 'lucide-react'
import { useAuth } from '@/contexts/AuthContext'
import { useMannequinStudio } from '@/hooks/useMannequinStudio'
import { useWardrobe, type ExtractedProductData } from '@/hooks/useWardrobe'
import {
  useOutfitsAndWishlist,
  type QaReportShape,
  type TryOnSlotPayload,
} from '@/hooks/useOutfitsAndWishlist'
import { usePrivateSignedUrls } from '@/hooks/usePrivateSignedUrls'
import {
  EditorialOutfitCard,
  type EditorialOutfitPiece,
} from '@/components/outfit/EditorialOutfitCard'
import { ShareOutfitModal } from '@/components/outfit/ShareOutfitModal'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { extractFirstName, formatBrl } from '@/lib/formatters'
import type {
  GarmentCategory,
  GenderPreset,
  HardConstraints,
  OutfitQaStatus,
  SlotSourceType,
  WardrobeItemRow,
} from '@/types/database'

const SLOT_ORDER: Array<{ key: GarmentCategory; label: string; optional?: boolean }> = [
  { key: 'outerwear', label: 'Outerwear', optional: true },
  { key: 'tops', label: 'Tops' },
  { key: 'bottoms', label: 'Bottoms' },
  { key: 'shoes', label: 'Shoes' },
  { key: 'accessories', label: 'Accessories', optional: true },
]

interface UrlDraftItem {
  url: string
  name: string
  brand: string
  storeName: string
  colorName: string
  dominantHex: string
  sizeSelected: string
  pixPrice: string
  cardPrice: string
  installmentsText: string
  variantSku: string
  externalImageUrl: string | null
  uploadedStoragePath: string | null
  blockedData: ExtractedProductData | null
  isExtracting: boolean
  editingVariant: boolean
}

interface ComposerSlotState {
  enabled: boolean
  mode: SlotSourceType // 'url' | 'wardrobe' | 'auto'
  wardrobeItemId: string | null
  urlDraft: UrlDraftItem
}

function emptyUrlDraft(initialUrl = ''): UrlDraftItem {
  return {
    url: initialUrl,
    name: '',
    brand: '',
    storeName: '',
    colorName: '',
    dominantHex: '',
    sizeSelected: '',
    pixPrice: '',
    cardPrice: '',
    installmentsText: '',
    variantSku: '',
    externalImageUrl: null,
    uploadedStoragePath: null,
    blockedData: null,
    isExtracting: false,
    editingVariant: false,
  }
}

function hexDistance(hexA: string | null | undefined, hexB: string | null | undefined): number {
  if (!hexA || !hexB || !/^#[0-9a-fA-F]{6}$/.test(hexA) || !/^#[0-9a-fA-F]{6}$/.test(hexB)) {
    return 999
  }
  const r1 = parseInt(hexA.slice(1, 3), 16)
  const g1 = parseInt(hexA.slice(3, 5), 16)
  const b1 = parseInt(hexA.slice(5, 7), 16)
  const r2 = parseInt(hexB.slice(1, 3), 16)
  const g2 = parseInt(hexB.slice(3, 5), 16)
  const b2 = parseInt(hexB.slice(5, 7), 16)
  return Math.sqrt((r1 - r2) ** 2 + (g1 - g2) ** 2 + (b1 - b2) ** 2)
}

export function TryOnPage() {
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  const { user, profile } = useAuth()
  const { activeMannequin, workingMannequin, urlNonce: manNonce } = useMannequinStudio()
  const {
    items: wardrobeItems,
    signedUrlMap: wardrobeSignedUrls,
    uploadGarmentImage,
    extractProductUrl,
  } = useWardrobe()
  const {
    createWishlistItem,
    generateVirtualTryOn,
    isGeneratingTryOn,
    saveManualBridgeOutfit,
    updateOutfitFlags,
  } = useOutfitsAndWishlist()

  const initialMode = searchParams.get('mode') === 'multi' ? 'multi' : 'single'
  const initialUrlParam = searchParams.get('url') ?? ''
  const initialWardrobeItemId = searchParams.get('wardrobe_item') ?? ''

  const [composerMode, setComposerMode] = useState<'single' | 'multi'>(initialMode)
  const [activePasteSlot, setActivePasteSlot] = useState<GarmentCategory>('tops')
  const [occasion, setOccasion] = useState('Smart Casual')
  const [slots, setSlots] = useState<Record<GarmentCategory, ComposerSlotState>>(() => ({
    outerwear: { enabled: true, mode: 'auto', wardrobeItemId: null, urlDraft: emptyUrlDraft() },
    tops: {
      enabled: true,
      mode: initialUrlParam ? 'url' : 'auto',
      wardrobeItemId: null,
      urlDraft: emptyUrlDraft(initialUrlParam),
    },
    bottoms: { enabled: true, mode: 'auto', wardrobeItemId: null, urlDraft: emptyUrlDraft() },
    shoes: { enabled: true, mode: 'auto', wardrobeItemId: null, urlDraft: emptyUrlDraft() },
    accessories: { enabled: false, mode: 'auto', wardrobeItemId: null, urlDraft: emptyUrlDraft() },
  }))

  // Rendered Outfit Result State
  const [renderedOutfitId, setRenderedOutfitId] = useState<string | null>(null)
  const [renderedImageUrl, setRenderedImageUrl] = useState<string | null>(null)
  const [renderedQaStatus, setRenderedQaStatus] = useState<OutfitQaStatus>('verified')
  const [renderedQaReport, setRenderedQaReport] = useState<QaReportShape | null>(null)
  const [renderedModel, setRenderedModel] = useState<string | null>(null)
  const [isSavedToLookbook, setIsSavedToLookbook] = useState(false)
  const [bridgePrompt, setBridgePrompt] = useState<string | null>(null)
  const [bridgeReason, setBridgeReason] = useState<string | null>(null)
  const [copiedBridge, setCopiedBridge] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [shareOpen, setShareOpen] = useState(false)
  const [wishlistUploadNonce, setWishlistUploadNonce] = useState<number>(() => Date.now())

  const screenshotInputs = useRef<Partial<Record<GarmentCategory, HTMLInputElement | null>>>({})
  const bridgeUploadInput = useRef<HTMLInputElement | null>(null)
  const autoExtractedInitialRef = useRef(false)
  const appliedWardrobeParamRef = useRef(false)

  const targetMannequin = activeMannequin ?? workingMannequin
  const { data: manSignedUrls = {} } = usePrivateSignedUrls(
    'mannequin-renders',
    [targetMannequin?.render_front_path],
    manNonce
  )
  const baseMannequinUrl = targetMannequin?.render_front_path
    ? manSignedUrls[targetMannequin.render_front_path] ?? null
    : null

  const uploadedWishlistPaths = SLOT_ORDER.map((s) => slots[s.key].urlDraft.uploadedStoragePath)
  const { data: wishlistSignedUrls = {} } = usePrivateSignedUrls(
    'wardrobe-items',
    uploadedWishlistPaths,
    wishlistUploadNonce
  )

  const ownerName = extractFirstName(
    profile?.display_name ||
      (user?.user_metadata?.given_name as string | undefined) ||
      user?.email ||
      'SAMUEL'
  )
  const gender: GenderPreset = profile?.gender === 'female' ? 'female' : 'male'
  const budgetCeiling = (profile?.hard_constraints as HardConstraints | null)?.budget_ceiling_brl ?? null

  // Pre-select an owned item when navigated via `?wardrobe_item=<id>`
  useEffect(() => {
    if (!initialWardrobeItemId || appliedWardrobeParamRef.current || wardrobeItems.length === 0) return
    const found = wardrobeItems.find((i) => i.id === initialWardrobeItemId)
    if (!found) return
    appliedWardrobeParamRef.current = true
    setSlots((prev) => ({
      ...prev,
      [found.category]: {
        ...prev[found.category],
        enabled: true,
        mode: 'wardrobe',
        wardrobeItemId: found.id,
      },
    }))
  }, [initialWardrobeItemId, wardrobeItems])

  const updateSlot = (
    key: GarmentCategory,
    updater: (prev: ComposerSlotState) => ComposerSlotState
  ) => {
    setSlots((prev) => ({ ...prev, [key]: updater(prev[key]) }))
  }

  const handleExtractSlotUrl = async (slotKey: GarmentCategory, overrideUrl?: string) => {
    const targetUrl = (overrideUrl ?? slots[slotKey].urlDraft.url).trim()
    if (!targetUrl) return
    setErrorMessage(null)
    updateSlot(slotKey, (prev) => ({
      ...prev,
      urlDraft: { ...prev.urlDraft, isExtracting: true, blockedData: null },
    }))

    try {
      const data = await extractProductUrl(targetUrl)

      // In single-item mode, if the store product belongs to a different category (e.g. shoes/outerwear), move it cleanly
      const destinationKey: GarmentCategory =
        composerMode === 'single' && data.status === 'extracted' && data.category && data.category !== slotKey
          ? data.category
          : slotKey

      if (destinationKey !== slotKey) {
        if (data.stored_image_path) setWishlistUploadNonce(Date.now())
        setSlots((prev) => ({
          ...prev,
          [slotKey]: { ...prev[slotKey], mode: 'auto', urlDraft: emptyUrlDraft() },
          [destinationKey]: {
            ...prev[destinationKey],
            enabled: true,
            mode: 'url',
            urlDraft: {
              ...emptyUrlDraft(data.product_url || targetUrl),
              name: data.name || '',
              brand: data.brand || data.store_name || '',
              storeName: data.store_name || '',
              colorName: data.variant_color_name || '',
              pixPrice: data.pix_price ? String(data.pix_price) : '',
              cardPrice: data.card_price ? String(data.card_price) : '',
              installmentsText: data.installments_text || '',
              variantSku: data.variant_sku || '',
              externalImageUrl: data.signed_image_url || data.image_url || null,
              uploadedStoragePath: data.stored_image_path || null,
            },
          },
        }))
        setActivePasteSlot(destinationKey)
        return
      }

      if (data.status === 'blocked') {
        updateSlot(slotKey, (prev) => ({
          ...prev,
          urlDraft: {
            ...prev.urlDraft,
            isExtracting: false,
            blockedData: data,
            storeName: data.store_name || prev.urlDraft.storeName,
            brand: data.store_name || prev.urlDraft.brand,
          },
        }))
        return
      }

      if (data.status === 'error') {
        setErrorMessage(data.error || 'Could not extract store URL.')
        updateSlot(slotKey, (prev) => ({
          ...prev,
          urlDraft: { ...prev.urlDraft, isExtracting: false },
        }))
        return
      }

      if (data.stored_image_path) setWishlistUploadNonce(Date.now())
      updateSlot(slotKey, (prev) => ({
        ...prev,
        urlDraft: {
          ...prev.urlDraft,
          isExtracting: false,
          url: data.product_url || targetUrl,
          name: data.name || prev.urlDraft.name,
          brand: data.brand || data.store_name || prev.urlDraft.brand,
          storeName: data.store_name || prev.urlDraft.storeName,
          colorName: data.variant_color_name || prev.urlDraft.colorName,
          pixPrice: data.pix_price ? String(data.pix_price) : prev.urlDraft.pixPrice,
          cardPrice: data.card_price ? String(data.card_price) : prev.urlDraft.cardPrice,
          installmentsText: data.installments_text || prev.urlDraft.installmentsText,
          variantSku: data.variant_sku || prev.urlDraft.variantSku,
          externalImageUrl:
            data.signed_image_url || data.image_url || prev.urlDraft.externalImageUrl,
          uploadedStoragePath:
            data.stored_image_path || prev.urlDraft.uploadedStoragePath,
        },
      }))
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Store URL extraction failed.')
      updateSlot(slotKey, (prev) => ({
        ...prev,
        urlDraft: { ...prev.urlDraft, isExtracting: false },
      }))
    }
  }

  // Auto-run extraction when arriving from Homepage hero URL bar (`?url=...`)
  useEffect(() => {
    if (initialUrlParam && !autoExtractedInitialRef.current) {
      autoExtractedInitialRef.current = true
      void handleExtractSlotUrl('tops', initialUrlParam)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialUrlParam])

  const handleUploadSlotScreenshot = async (slotKey: GarmentCategory, file: File | undefined) => {
    if (!file) return
    setErrorMessage(null)
    try {
      const { path } = await uploadGarmentImage(file, 'originals')
      setWishlistUploadNonce(Date.now())
      updateSlot(slotKey, (prev) => ({
        ...prev,
        mode: 'url',
        enabled: true,
        urlDraft: {
          ...prev.urlDraft,
          uploadedStoragePath: path,
          blockedData: prev.urlDraft.blockedData,
        },
      }))
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Screenshot upload failed.')
    } finally {
      const input = screenshotInputs.current[slotKey]
      if (input) input.value = ''
    }
  }

  // Global Ctrl+V screenshot paste attaches to the active URL slot!
  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const items = e.clipboardData?.items
      if (!items) return
      for (const entry of items) {
        if (entry.type.startsWith('image/')) {
          const file = entry.getAsFile()
          if (file) {
            e.preventDefault()
            void handleUploadSlotScreenshot(activePasteSlot, file)
            return
          }
        }
      }
    }
    window.addEventListener('paste', onPaste)
    return () => window.removeEventListener('paste', onPaste)
  })

  // Resolve each active slot into a concrete garment (Owned, Store URL, or Smart Auto-Fill)
  const resolvedSlots = useMemo(() => {
    const getAutoWardrobeItem = (cat: GarmentCategory): WardrobeItemRow | null => {
      const cleanMatches = wardrobeItems.filter(
        (i) => i.category === cat && (i.laundry_status ?? 'clean') === 'clean'
      )
      if (cleanMatches.length > 0) return cleanMatches[0]
      return wardrobeItems.find((i) => i.category === cat) ?? null
    }

    const result: Array<{
      slotKey: GarmentCategory
      mode: SlotSourceType
      wardrobeItem: WardrobeItemRow | null
      urlDraft: UrlDraftItem | null
      displayLabel: string
      name: string
      imageUrl: string | null
      storagePath: string | null
      externalImageUrl: string | null
      dominantHex: string | undefined
      colorName: string | undefined
      brand: string | undefined
      storeName: string | undefined
      pixPrice: number | null
      cardPrice: number | null
    }> = []

    for (const { key, label } of SLOT_ORDER) {
      const st = slots[key]
      if (!st.enabled) continue

      if (st.mode === 'url') {
        const d = st.urlDraft
        const hasInfo = Boolean(d.name || d.url || d.uploadedStoragePath || d.externalImageUrl)
        if (!hasInfo) continue
        const pixNum = d.pixPrice && !Number.isNaN(Number(d.pixPrice)) ? Number(d.pixPrice) : null
        const cardNum = d.cardPrice && !Number.isNaN(Number(d.cardPrice)) ? Number(d.cardPrice) : pixNum
        const signedShot = d.uploadedStoragePath ? wishlistSignedUrls[d.uploadedStoragePath] ?? null : null
        result.push({
          slotKey: key,
          mode: 'url',
          wardrobeItem: null,
          urlDraft: d,
          displayLabel: (d.name || `${d.storeName || 'STORE'} ${label}`).toUpperCase(),
          name: d.name || `${d.storeName || 'Store'} ${label}`,
          imageUrl: signedShot || d.externalImageUrl,
          storagePath: d.uploadedStoragePath,
          externalImageUrl: d.externalImageUrl,
          dominantHex: d.dominantHex || undefined,
          colorName: d.colorName || undefined,
          brand: d.brand || d.storeName || undefined,
          storeName: d.storeName || undefined,
          pixPrice: pixNum,
          cardPrice: cardNum,
        })
      } else {
        const owned =
          st.mode === 'wardrobe' && st.wardrobeItemId
            ? wardrobeItems.find((w) => w.id === st.wardrobeItemId) ?? null
            : getAutoWardrobeItem(key)
        if (!owned) continue
        const bestPath = owned.flatlay_image_path || owned.original_image_path
        const signed = bestPath ? wardrobeSignedUrls[bestPath] ?? null : null
        result.push({
          slotKey: key,
          mode: st.mode,
          wardrobeItem: owned,
          urlDraft: null,
          displayLabel: (owned.subcategory || owned.name).toUpperCase(),
          name: owned.name,
          imageUrl: signed,
          storagePath: bestPath,
          externalImageUrl: null,
          dominantHex: owned.dominant_hex ?? undefined,
          colorName: owned.color_name ?? undefined,
          brand: owned.brand ?? undefined,
          storeName: owned.store_name ?? undefined,
          pixPrice: null,
          cardPrice: null,
        })
      }
    }

    return result
  }, [slots, wardrobeItems, wardrobeSignedUrls, wishlistSignedUrls])

  // Total to Buy (Pix & Card) + Duplicate Closet Warnings
  const purchaseSummary = useMemo(() => {
    const urlSlots = resolvedSlots.filter((s) => s.mode === 'url')
    const totalPix = urlSlots.reduce((sum, s) => sum + (s.pixPrice ?? 0), 0)
    const totalCard = urlSlots.reduce((sum, s) => sum + (s.cardPrice ?? s.pixPrice ?? 0), 0)

    const duplicates: Array<{ storeItemName: string; ownedName: string }> = []
    for (const s of urlSlots) {
      const similar = wardrobeItems.find(
        (w) =>
          w.category === s.slotKey &&
          ((s.colorName &&
            w.color_name &&
            w.color_name.toLowerCase().includes(s.colorName.toLowerCase())) ||
            hexDistance(s.dominantHex, w.dominant_hex) < 48)
      )
      if (similar) {
        duplicates.push({ storeItemName: s.name, ownedName: similar.name })
      }
    }

    const exceedsBudget =
      budgetCeiling !== null &&
      urlSlots.some((s) => s.pixPrice !== null && s.pixPrice > budgetCeiling)

    return {
      urlCount: urlSlots.length,
      totalPix,
      totalCard,
      duplicates,
      exceedsBudget,
    }
  }, [resolvedSlots, wardrobeItems, budgetCeiling])

  const cardPieces: EditorialOutfitPiece[] = useMemo(
    () =>
      resolvedSlots.map((s) => ({
        id: `${s.slotKey}-${s.wardrobeItem?.id || s.urlDraft?.url || s.name}`,
        slot: s.slotKey,
        displayLabel: s.displayLabel,
        slotSource: s.mode,
        imageUrl: s.imageUrl,
        dominantHex: s.dominantHex,
        storeName: s.storeName,
        pixPrice: s.pixPrice,
      })),
    [resolvedSlots]
  )

  const handleRenderTryOn = async () => {
    if (resolvedSlots.length === 0) {
      setErrorMessage(
        'Configure at least one Store URL or Owned Wardrobe piece before rendering.'
      )
      return
    }
    if (!targetMannequin?.render_front_path) {
      setErrorMessage(
        'Approve your Mannequin v1 in Onboarding Step 3 first so Virtual Try-On has a locked identity anchor.'
      )
      return
    }

    const missingPhotoUrlSlots = resolvedSlots.filter(
      (s) => s.mode === 'url' && !s.storagePath && !s.externalImageUrl
    )
    if (missingPhotoUrlSlots.length > 0) {
      setErrorMessage(
        `Credit Protection: ${missingPhotoUrlSlots
          .map((s) => s.name)
          .join(', ')} has no product image yet. Click Photo or press Ctrl+V with a screenshot first so AI matches the exact color and pattern on the first try.`
      )
      return
    }

    setErrorMessage(null)
    setBridgePrompt(null)
    setBridgeReason(null)

    try {
      // 1. Persist any Store URL slots cleanly onto the separate `wishlist_items` shelf first
      const payloadSlots: TryOnSlotPayload[] = []
      for (const s of resolvedSlots) {
        let wishlistId: string | null = null
        if (s.mode === 'url' && s.urlDraft) {
          const createdWish = await createWishlistItem({
            name: s.name,
            category: s.slotKey,
            brand: s.brand ?? null,
            store_name: s.storeName ?? null,
            product_url: s.urlDraft.url || null,
            variant_sku: s.urlDraft.variantSku || null,
            variant_color_name: s.colorName ?? null,
            dominant_hex: s.dominantHex ?? null,
            size_selected: s.urlDraft.sizeSelected || null,
            pix_price: s.pixPrice,
            card_price: s.cardPrice,
            installments_text: s.urlDraft.installmentsText || null,
            product_image_path: s.urlDraft.uploadedStoragePath,
          })
          wishlistId = createdWish.id
        }

        payloadSlots.push({
          slot: s.slotKey,
          slot_source: s.mode,
          display_label: s.displayLabel,
          name: s.name,
          wardrobe_item_id: s.wardrobeItem?.id ?? null,
          wishlist_item_id: wishlistId,
          color_name: s.colorName ?? null,
          dominant_hex: s.dominantHex ?? null,
          storage_path: s.storagePath,
          external_image_url: s.externalImageUrl,
          brand: s.brand ?? null,
        })
      }

      const urlLabel = resolvedSlots.find((s) => s.mode === 'url')?.name
      const title = urlLabel ? `Try-On: ${urlLabel}` : `Studio Look · ${occasion}`

      const res = await generateVirtualTryOn({
        slots: payloadSlots,
        title,
        occasion,
        reason_line:
          purchaseSummary.urlCount > 0
            ? `${purchaseSummary.urlCount} Store URL item${
                purchaseSummary.urlCount === 1 ? '' : 's'
              } paired with ${resolvedSlots.length - purchaseSummary.urlCount} owned pieces`
            : `Composed from ${resolvedSlots.length} owned wardrobe pieces`,
        source_type: purchaseSummary.urlCount > 0 ? 'url_tryon' : 'builder',
      })

      if (res.status === 'manual_bridge') {
        setBridgePrompt(res.prompt || null)
        setBridgeReason(res.reason || 'Running in $0 Manual Studio Bridge mode.')
        return
      }

      if (res.outfit) {
        setRenderedOutfitId(res.outfit.id)
        setRenderedImageUrl(res.signed_url ?? null)
        setRenderedQaStatus(res.qa_status ?? 'verified')
        setRenderedQaReport(res.qa_report ?? null)
        setRenderedModel(res.model ?? null)
        setIsSavedToLookbook(Boolean(res.outfit.is_saved))
      }
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Virtual Try-On render failed.'
      )
    }
  }

  const handleUploadBridgeResult = async (file: File | undefined) => {
    if (!file) return
    setErrorMessage(null)
    try {
      const payloadSlots: TryOnSlotPayload[] = resolvedSlots.map((s) => ({
        slot: s.slotKey,
        slot_source: s.mode,
        display_label: s.displayLabel,
        name: s.name,
        wardrobe_item_id: s.wardrobeItem?.id ?? null,
      }))
      const saved = await saveManualBridgeOutfit({
        file,
        mannequinId: targetMannequin?.id ?? null,
        mannequinVersion: targetMannequin?.version ?? 1,
        title: `Studio Bridge Try-On · ${occasion}`,
        occasion,
        sourceType: purchaseSummary.urlCount > 0 ? 'url_tryon' : 'builder',
        slots: payloadSlots,
      })
      setRenderedOutfitId(saved.id)
      setRenderedQaStatus('manual_bridge')
      setIsSavedToLookbook(true)
      setBridgePrompt(null)
      navigate(`/outfit/${saved.id}`)
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Could not save bridge render.'
      )
    }
  }

  const handleToggleSave = async () => {
    if (!renderedOutfitId) return
    const next = !isSavedToLookbook
    await updateOutfitFlags({ id: renderedOutfitId, patch: { is_saved: next } })
    setIsSavedToLookbook(next)
  }

  const displayedSlotsForUi =
    composerMode === 'single'
      ? SLOT_ORDER.filter((s) => s.key === activePasteSlot || slots[s.key].mode === 'url' || s.key !== 'accessories')
      : SLOT_ORDER

  return (
    <div className="space-y-6">
      {/* Header */}
      <header className="flex flex-col justify-between gap-4 border-b border-hairline pb-5 sm:flex-row sm:items-end">
        <div>
          <p className="text-[11px] font-semibold tracking-[0.12em] text-caption uppercase">
            Instant Virtual Try-On Studio · Wishlist ≠ Owned Wardrobe
          </p>
          <h1 className="font-editorial mt-1 text-[34px] leading-tight text-ink sm:text-[42px]">
            Try On Store Links With Your Real Closet
          </h1>
        </div>

        {/* Single Item | Multi-Item Segmented Toggle */}
        <div className="inline-flex self-start rounded-[8px] border border-hairline bg-surface p-1 text-xs font-semibold sm:self-auto">
          <button
            type="button"
            onClick={() => setComposerMode('single')}
            className={`h-8 rounded-[6px] px-3.5 transition-studio ${
              composerMode === 'single'
                ? 'bg-ink text-on-ink'
                : 'text-secondary hover:text-ink'
            }`}
          >
            Single Item
          </button>
          <button
            type="button"
            onClick={() => setComposerMode('multi')}
            className={`h-8 rounded-[6px] px-3.5 transition-studio ${
              composerMode === 'multi'
                ? 'bg-ink text-on-ink'
                : 'text-secondary hover:text-ink'
            }`}
          >
            Multi-Item (1–5 URLs)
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

      {/* 42% Composer / 58% Live Editorial Outfit Card */}
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[42%_58%]">
        {/* LEFT 42%: 5-Slot Composer + Purchase Decision Strip */}
        <section className="space-y-4">
          <div className="space-y-3">
            {displayedSlotsForUi.map(({ key, label, optional }) => {
              const slotState = slots[key]
              const categoryWardrobe = wardrobeItems.filter((w) => w.category === key)
              const resolved = resolvedSlots.find((r) => r.slotKey === key)
              const d = slotState.urlDraft

              return (
                <div
                  key={key}
                  onClick={() => setActivePasteSlot(key)}
                  className={`rounded-[12px] border bg-surface p-4 transition-studio ${
                    activePasteSlot === key
                      ? 'border-ink/40 shadow-2xs'
                      : 'border-hairline'
                  }`}
                >
                  {/* Slot Header + Mode Switcher */}
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      {optional && (
                        <input
                          type="checkbox"
                          checked={slotState.enabled}
                          onChange={(e) =>
                            updateSlot(key, (prev) => ({
                              ...prev,
                              enabled: e.target.checked,
                            }))
                          }
                          aria-label={`Include ${label} slot`}
                          className="h-3.5 w-3.5 accent-[#9B7B56]"
                        />
                      )}
                      <span className="text-xs font-bold tracking-[0.08em] text-ink uppercase">
                        {label}
                      </span>
                    </div>

                    {slotState.enabled && (
                      <div className="inline-flex rounded-[7px] border border-hairline bg-canvas p-0.5 text-[11px] font-medium">
                        {(
                          [
                            { id: 'url', text: 'Paste URL' },
                            { id: 'wardrobe', text: 'My Wardrobe' },
                            { id: 'auto', text: 'Auto-Fill' },
                          ] as const
                        ).map((opt) => (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() =>
                              updateSlot(key, (prev) => ({
                                ...prev,
                                mode: opt.id,
                                enabled: true,
                              }))
                            }
                            className={`h-6 rounded-[5px] px-2 transition-studio ${
                              slotState.mode === opt.id
                                ? 'bg-surface font-semibold text-ink shadow-2xs'
                                : 'text-caption hover:text-ink'
                            }`}
                          >
                            {opt.text}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  {!slotState.enabled ? (
                    <p className="mt-2 text-xs text-caption">
                      Optional slot off — check to layer {label.toLowerCase()}.
                    </p>
                  ) : slotState.mode === 'url' ? (
                    <div className="mt-3 space-y-3">
                      <div className="flex gap-2">
                        <input
                          type="url"
                          value={d.url}
                          onChange={(e) =>
                            updateSlot(key, (prev) => ({
                              ...prev,
                              urlDraft: { ...prev.urlDraft, url: e.target.value },
                            }))
                          }
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault()
                              void handleExtractSlotUrl(key)
                            }
                          }}
                          placeholder={`Paste ${label.toLowerCase()} store URL (Renner, C&A, Zara...)`}
                          className="h-9 flex-1 rounded-[8px] border border-hairline bg-canvas px-3 text-xs text-ink placeholder:text-caption"
                        />
                        <Button
                          type="button"
                          variant="secondary"
                          size="sm"
                          disabled={d.isExtracting || !d.url.trim()}
                          onClick={() => void handleExtractSlotUrl(key)}
                        >
                          {d.isExtracting ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <Link2 className="h-3.5 w-3.5 stroke-[1.6]" />
                          )}
                          <span>Fetch</span>
                        </Button>
                      </div>

                      {/* HTTP 403 Blocked Fallback Card */}
                      {d.blockedData && (
                        <div className="space-y-2 rounded-[8px] border border-hairline bg-studio-well/75 p-3 text-xs">
                          <div className="flex items-center gap-1.5 font-semibold text-ink">
                            <ClipboardPaste className="h-3.5 w-3.5 stroke-[1.6]" />
                            <span>
                              {d.blockedData.store_name || 'Store'} blocked preview (HTTP{' '}
                              {d.blockedData.http_status || 403})
                            </span>
                          </div>
                          <p className="text-[11px] leading-relaxed text-secondary">
                            Press <strong className="text-ink">Ctrl+V</strong> to paste a product screenshot into this slot, or upload an image &amp; enter details below.
                          </p>
                        </div>
                      )}

                      {/* Extracted Store / Variant / Pix Price State Chip + Verified Photo Thumbnail */}
                      {(d.name || d.uploadedStoragePath || d.blockedData) && (
                        <div className="space-y-2.5 rounded-[8px] border border-hairline bg-canvas/70 p-3">
                          <div className="flex items-start justify-between gap-2.5">
                            <div className="flex min-w-0 items-center gap-2.5">
                              {resolved?.imageUrl ? (
                                <img
                                  src={resolved.imageUrl}
                                  alt={d.name || label}
                                  className="h-12 w-12 shrink-0 rounded-[6px] border border-hairline bg-studio-well object-contain"
                                />
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => screenshotInputs.current[key]?.click()}
                                  title="No product image yet — click or Ctrl+V to attach photo before rendering"
                                  className="flex h-12 w-12 shrink-0 flex-col items-center justify-center rounded-[6px] border border-dashed border-drift/50 bg-drift-tint text-[9px] font-semibold text-drift"
                                >
                                  <Upload className="h-3.5 w-3.5" />
                                  <span>Photo</span>
                                </button>
                              )}

                              <div className="min-w-0">
                                <p className="truncate text-xs font-semibold text-ink">
                                  {d.name || `Manual ${label} Item`}
                                </p>
                                <p className="tabular-nums text-[11px] text-secondary">
                                  {[
                                    d.storeName || d.brand || 'Online Store',
                                    d.colorName || null,
                                    d.pixPrice ? `${formatBrl(Number(d.pixPrice))} Pix` : null,
                                    d.installmentsText || null,
                                  ]
                                    .filter(Boolean)
                                    .join(' · ')}
                                </p>
                              </div>
                            </div>

                            <div className="flex shrink-0 items-center gap-1">
                              <button
                                type="button"
                                onClick={() =>
                                  updateSlot(key, (prev) => ({
                                    ...prev,
                                    urlDraft: {
                                      ...prev.urlDraft,
                                      editingVariant: !prev.urlDraft.editingVariant,
                                    },
                                  }))
                                }
                                title="Fix wrong color variant or price"
                                className="inline-flex h-7 items-center gap-1 rounded-[6px] border border-hairline bg-surface px-2 text-[10.5px] font-medium text-secondary hover:text-ink"
                              >
                                <SlidersHorizontal className="h-3 w-3" />
                                <span>Variant</span>
                              </button>

                              <button
                                type="button"
                                onClick={() => screenshotInputs.current[key]?.click()}
                                title="Upload or replace product screenshot"
                                className="inline-flex h-7 items-center gap-1 rounded-[6px] border border-hairline bg-surface px-2 text-[10.5px] font-medium text-secondary hover:text-ink"
                              >
                                <Upload className="h-3 w-3" />
                                <span>Photo</span>
                              </button>
                            </div>
                          </div>

                          {!resolved?.imageUrl && (
                            <p className="flex items-center gap-1.5 rounded-[6px] bg-drift-tint px-2.5 py-1.5 text-[11px] font-medium text-drift">
                              <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                              <span>
                                No product image captured yet—press <strong>Ctrl+V</strong> with a screenshot or click <strong>Photo</strong> so AI matches the exact color on the first render.
                              </span>
                            </p>
                          )}

                          {/* Inline Variant / Manual Fallback Fields */}
                          {(d.editingVariant || d.blockedData || !d.name) && (
                            <div className="grid grid-cols-2 gap-2 border-t border-hairline pt-2.5">
                              <input
                                type="text"
                                value={d.name}
                                onChange={(e) =>
                                  updateSlot(key, (prev) => ({
                                    ...prev,
                                    urlDraft: { ...prev.urlDraft, name: e.target.value },
                                  }))
                                }
                                placeholder="Item name"
                                className="col-span-2 h-8 rounded-[6px] border border-hairline bg-surface px-2.5 text-xs text-ink"
                              />
                              <input
                                type="text"
                                value={d.colorName}
                                onChange={(e) =>
                                  updateSlot(key, (prev) => ({
                                    ...prev,
                                    urlDraft: { ...prev.urlDraft, colorName: e.target.value },
                                  }))
                                }
                                placeholder="Color variant"
                                className="h-8 rounded-[6px] border border-hairline bg-surface px-2.5 text-xs text-ink"
                              />
                              <div className="flex items-center gap-1.5">
                                <input
                                  type="color"
                                  value={/^#[0-9a-fA-F]{6}$/.test(d.dominantHex) ? d.dominantHex : '#6E665C'}
                                  onChange={(e) =>
                                    updateSlot(key, (prev) => ({
                                      ...prev,
                                      urlDraft: {
                                        ...prev.urlDraft,
                                        dominantHex: e.target.value.toUpperCase(),
                                      },
                                    }))
                                  }
                                  className="h-8 w-8 rounded border border-hairline bg-surface p-0.5"
                                />
                                <input
                                  type="number"
                                  step="0.01"
                                  value={d.pixPrice}
                                  onChange={(e) =>
                                    updateSlot(key, (prev) => ({
                                      ...prev,
                                      urlDraft: { ...prev.urlDraft, pixPrice: e.target.value },
                                    }))
                                  }
                                  placeholder="Pix R$"
                                  className="tabular-nums h-8 w-full rounded-[6px] border border-hairline bg-surface px-2 text-xs text-ink"
                                />
                              </div>
                            </div>
                          )}
                        </div>
                      )}

                      <input
                        ref={(el) => {
                          screenshotInputs.current[key] = el
                        }}
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        onChange={(e) =>
                          void handleUploadSlotScreenshot(key, e.target.files?.[0])
                        }
                        className="sr-only"
                      />
                    </div>
                  ) : slotState.mode === 'wardrobe' ? (
                    <div className="mt-2.5">
                      {categoryWardrobe.length === 0 ? (
                        <div className="flex items-center justify-between rounded-[8px] border border-dashed border-hairline bg-canvas px-3 py-2 text-xs text-caption">
                          <span>No owned {label.toLowerCase()} yet.</span>
                          <button
                            type="button"
                            onClick={() => navigate(`/wardrobe/new?category=${key}`)}
                            className="font-semibold text-ink underline"
                          >
                            + Add
                          </button>
                        </div>
                      ) : (
                        <select
                          value={slotState.wardrobeItemId ?? categoryWardrobe[0].id}
                          onChange={(e) =>
                            updateSlot(key, (prev) => ({
                              ...prev,
                              wardrobeItemId: e.target.value,
                            }))
                          }
                          className="h-9 w-full rounded-[8px] border border-hairline bg-canvas px-3 text-xs font-medium text-ink"
                        >
                          {categoryWardrobe.map((item) => (
                            <option key={item.id} value={item.id}>
                              {item.name}
                              {item.color_name ? ` (${item.color_name})` : ''}
                              {item.laundry_status && item.laundry_status !== 'clean'
                                ? ` [${item.laundry_status}]`
                                : ''}
                            </option>
                          ))}
                        </select>
                      )}
                    </div>
                  ) : (
                    <div className="mt-2.5 flex items-center justify-between rounded-[8px] border border-hairline bg-canvas/70 px-3 py-2 text-xs">
                      {resolved?.wardrobeItem ? (
                        <>
                          <span className="truncate font-medium text-ink">
                            Auto-filled: {resolved.wardrobeItem.name}
                          </span>
                          <Badge variant="verified" className="px-2 py-0 text-[10px]">
                            In Wardrobe
                          </Badge>
                        </>
                      ) : (
                        <span className="text-caption">
                          No clean owned {label.toLowerCase()} yet — switch to Paste URL or add to wardrobe.
                        </span>
                      )}
                    </div>
                  )}
                </div>
              )
            })}
          </div>

          {/* Purchase Decision, Duplicate Warning & Primary AI Render CTA */}
          <div className="space-y-4 rounded-[12px] border border-hairline bg-surface p-5 shadow-[var(--shadow-card)]">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-[10.5px] font-semibold tracking-[0.1em] text-caption uppercase">
                  Purchase Decision Summary
                </p>
                <p className="tabular-nums mt-0.5 text-lg font-bold text-ink">
                  {purchaseSummary.urlCount > 0
                    ? `${formatBrl(purchaseSummary.totalPix)} Pix`
                    : 'R$ 0,00 (100% Owned)'}
                </p>
                {purchaseSummary.urlCount > 0 && purchaseSummary.totalCard > purchaseSummary.totalPix && (
                  <p className="tabular-nums text-[11px] text-caption">
                    Card total: {formatBrl(purchaseSummary.totalCard)} · Saved to Wishlist shelf only
                  </p>
                )}
              </div>

              <select
                aria-label="Styling occasion"
                value={occasion}
                onChange={(e) => setOccasion(e.target.value)}
                className="h-9 rounded-[8px] border border-hairline bg-canvas px-2.5 text-xs font-medium text-ink"
              >
                <option value="Home Office">Home Office</option>
                <option value="Smart Casual">Smart Casual</option>
                <option value="Saturday Church">Saturday Church</option>
                <option value="Family Outing">Family Outing</option>
                <option value="Evening Dinner">Evening Dinner</option>
              </select>
            </div>

            {purchaseSummary.duplicates.length > 0 && (
              <div className="flex items-start gap-2 rounded-[8px] border border-bronze/35 bg-bronze-tint p-3 text-xs text-ink">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 stroke-[1.75]" />
                <div>
                  <strong>Duplicate Closet Check:</strong>{' '}
                  {purchaseSummary.duplicates.map((dup) => (
                    <span key={dup.storeItemName}>
                      &ldquo;{dup.storeItemName}&rdquo; closely overlaps your owned{' '}
                      <strong>{dup.ownedName}</strong>.{' '}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {purchaseSummary.exceedsBudget && budgetCeiling !== null && (
              <div className="tabular-nums rounded-[8px] border border-drift/25 bg-drift-tint p-3 text-xs text-drift">
                <strong>Budget Ceiling Alert:</strong> One or more store items exceed your{' '}
                {formatBrl(budgetCeiling)} per-item Pix limit.
              </div>
            )}

            <Button
              type="button"
              variant="ai"
              size="lg"
              disabled={isGeneratingTryOn || resolvedSlots.length === 0}
              onClick={() => void handleRenderTryOn()}
              className="w-full"
            >
              {isGeneratingTryOn ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Rendering Virtual Try-On &amp; Running Trust QA...</span>
                </>
              ) : (
                <>
                  <Sparkles className="h-4 w-4 stroke-[1.75]" />
                  <span>
                    Render Virtual Try-On on Mannequin v{targetMannequin?.version ?? 1}
                  </span>
                </>
              )}
            </Button>

            {bridgePrompt && (
              <div className="space-y-2.5 rounded-[10px] border border-hairline bg-canvas p-3.5 text-xs">
                <p className="font-semibold text-ink">
                  $0 Manual Studio Bridge (`RENDER_PROVIDER=manual_bridge`)
                </p>
                {bridgeReason && <p className="text-secondary">{bridgeReason}</p>}
                <pre className="max-h-28 overflow-y-auto rounded border border-hairline bg-surface p-2 text-[10.5px] whitespace-pre-wrap text-secondary">
                  {bridgePrompt}
                </pre>
                <div className="flex flex-wrap gap-2">
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    onClick={() => {
                      void navigator.clipboard.writeText(bridgePrompt)
                      setCopiedBridge(true)
                      setTimeout(() => setCopiedBridge(false), 2000)
                    }}
                  >
                    {copiedBridge ? <Check className="h-3.5 w-3.5 text-sage" /> : <Copy className="h-3.5 w-3.5" />}
                    <span>{copiedBridge ? 'Prompt Copied' : 'Copy Try-On Prompt'}</span>
                  </Button>
                  <Button
                    type="button"
                    variant="primary"
                    size="sm"
                    onClick={() => bridgeUploadInput.current?.click()}
                  >
                    <Upload className="h-3.5 w-3.5" />
                    <span>Upload Rendered PNG</span>
                  </Button>
                  <input
                    ref={bridgeUploadInput}
                    type="file"
                    accept="image/png,image/webp,image/jpeg"
                    onChange={(e) => void handleUploadBridgeResult(e.target.files?.[0])}
                    className="sr-only"
                  />
                </div>
              </div>
            )}
          </div>
        </section>

        {/* RIGHT 58%: Live Signature Editorial Outfit Card + Earned Trust QA Strip */}
        <section className="space-y-4 lg:sticky lg:top-20">
          <EditorialOutfitCard
            ownerName={ownerName}
            gender={gender}
            mannequinImageUrl={renderedImageUrl || baseMannequinUrl}
            mannequinVersion={targetMannequin?.version ?? 1}
            occasion={occasion}
            pieces={cardPieces}
            qaStatus={isGeneratingTryOn ? 'pending' : renderedQaStatus}
            variant="hero"
            reasonLine={
              renderedOutfitId
                ? `AI Try-On rendered${renderedModel ? ` via ${renderedModel}` : ''} · ${
                    renderedQaStatus === 'verified'
                      ? 'Identity & Color-Truth Verified'
                      : renderedQaStatus === 'identity_drift'
                        ? 'Identity Drift Flagged — review before saving'
                        : renderedQaStatus === 'color_mismatch'
                          ? 'Color Mismatch Flagged — inspect swatches below'
                          : 'Manual Bridge Render'
                  }`
                : 'Live preview using your locked Mannequin v1 anchor — click Render Virtual Try-On to dress your mannequin.'
            }
          />

          {/* Earned Trust QA Report Card (Shown immediately after an AI try-on render) */}
          {renderedOutfitId && (
            <div className="space-y-4 rounded-[12px] border border-hairline bg-surface p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  {renderedQaStatus === 'verified' ? (
                    <Badge variant="verified">Earned Trust QA Passed</Badge>
                  ) : renderedQaStatus === 'identity_drift' ||
                    renderedQaStatus === 'color_mismatch' ? (
                    <Badge variant="drift">
                      {renderedQaStatus === 'identity_drift'
                        ? 'Identity Drift Flagged'
                        : 'Color Mismatch Detected'}
                    </Badge>
                  ) : (
                    <Badge variant="neutral">Studio Bridge</Badge>
                  )}
                  {renderedQaReport?.identity_notes && (
                    <span className="text-xs text-secondary">
                      {renderedQaReport.identity_notes}
                    </span>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    onClick={() => void handleToggleSave()}
                  >
                    <Bookmark className="h-3.5 w-3.5 stroke-[1.6]" />
                    <span>{isSavedToLookbook ? 'Saved in Lookbook' : 'Save to Lookbook'}</span>
                  </Button>

                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    onClick={() => setShareOpen(true)}
                  >
                    <Share2 className="h-3.5 w-3.5 stroke-[1.6]" />
                    <span>Share PNG</span>
                  </Button>

                  <Button
                    type="button"
                    variant="primary"
                    size="sm"
                    onClick={() => navigate(`/outfit/${renderedOutfitId}`)}
                  >
                    <ExternalLink className="h-3.5 w-3.5 stroke-[1.6]" />
                    <span>Detail &amp; Truth Slider</span>
                  </Button>
                </div>
              </div>

              {/* Color-Truth Swatch Pairs */}
              {renderedQaReport?.color_checks &&
                renderedQaReport.color_checks.length > 0 && (
                  <div className="grid grid-cols-1 gap-2 border-t border-hairline pt-3 sm:grid-cols-2">
                    {renderedQaReport.color_checks.map((chk) => (
                      <div
                        key={`${chk.slot}-${chk.label}`}
                        className="flex items-center justify-between rounded-[8px] border border-hairline bg-canvas px-3 py-2 text-xs"
                      >
                        <div className="min-w-0">
                          <p className="truncate font-semibold text-ink">
                            {chk.label || chk.slot}
                          </p>
                          <p className="tabular-nums text-[10.5px] text-caption">
                            Expected {chk.store_hex} → Render {chk.render_hex} (ΔE{' '}
                            {Number(chk.delta_e).toFixed(1)})
                          </p>
                        </div>
                        <div className="ml-2 flex shrink-0 items-center gap-1.5">
                          <span
                            style={{ backgroundColor: chk.store_hex }}
                            title={`Expected ${chk.store_hex}`}
                            className="h-4 w-4 rounded-full border border-hairline"
                          />
                          <span
                            style={{ backgroundColor: chk.render_hex }}
                            title={`Rendered ${chk.render_hex}`}
                            className="h-4 w-4 rounded-full border border-hairline"
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                )}

              {(renderedQaStatus === 'identity_drift' ||
                renderedQaStatus === 'color_mismatch') && (
                <div className="flex items-center justify-between rounded-[8px] border border-drift/25 bg-drift-tint px-3.5 py-2.5 text-xs text-drift">
                  <span>
                    Render was NOT auto-saved to Lookbook because QA flagged drift.
                  </span>
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    onClick={() => void handleRenderTryOn()}
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                    <span>Regenerate</span>
                  </Button>
                </div>
              )}
            </div>
          )}
        </section>
      </div>

      {/* Share / Export PNG Modal */}
      <ShareOutfitModal
        open={shareOpen}
        onClose={() => setShareOpen(false)}
        exportInput={{
          ownerName,
          mannequinImageUrl: renderedImageUrl || baseMannequinUrl,
          mannequinVersion: targetMannequin?.version ?? 1,
          occasion,
          reasonLine: `Styled in ATELIER · ${occasion}`,
          pieces: resolvedSlots.map((s) => ({
            id: s.slotKey,
            slot: s.slotKey,
            displayLabel: s.displayLabel,
            slotSource: s.mode,
            imageUrl: s.imageUrl,
            dominantHex: s.dominantHex,
            storeName: s.storeName,
            brand: s.brand,
            pixPrice: s.pixPrice,
            cardPrice: s.cardPrice,
          })),
        }}
      />
    </div>
  )
}
