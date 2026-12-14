import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  AlertCircle,
  ArrowRight,
  Camera,
  Check,
  ChevronDown,
  ChevronUp,
  Loader2,
  RefreshCw,
  ShieldCheck,
  Trash2,
  Upload,
} from 'lucide-react'
import { useAuth } from '@/contexts/AuthContext'
import { supabase } from '@/lib/supabase'
import { extractFirstName } from '@/lib/formatters'
import { formatFileSize } from '@/lib/imageCompression'
import {
  countUploadedReferencePhotos,
  getReferenceSlotPath,
  useMannequinStudio,
  type ReferencePhotoSlotKey,
} from '@/hooks/useMannequinStudio'
import { usePrivateSignedUrls } from '@/hooks/usePrivateSignedUrls'
import { OnboardingHeader } from '@/features/onboarding/components/OnboardingHeader'
import {
  PoseGuideSvg,
  REFERENCE_POSE_SLOTS,
} from '@/features/onboarding/components/PoseGuideSvg'
import {
  getDefaultSizesForGender,
  getSizeOptionsForGender,
  parseProfileDefaultSizes,
} from '@/features/onboarding/utils/sizingPresets'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import type { DefaultSizes, GenderPreset, SizingSystem } from '@/types/database'

const QUALITY_CHECKLIST = [
  'Stand in soft, indirect natural daylight facing a window—avoid harsh overhead shadows.',
  'Wear fitted clothing (crew tee/tank + straight bottoms) so true shoulder, waist, and leg proportions read accurately.',
  'Include both your full head and your shoes in the two Full Body shots (camera at chest height, ~2.5m away).',
  'Keep hair tucked behind ears and collarbones on the Side and 45° Face shots so jawline contours stay clear.',
  'Use a neutral expression at eye level with no sunglasses, hats, or portrait blur filters.',
]

export function OnboardingPhotosPage() {
  const { user, profile, refreshProfile } = useAuth()
  const navigate = useNavigate()
  const {
    workingMannequin,
    urlNonce,
    uploadReferencePhoto,
    deleteReferencePhoto,
    deleteAllReferencePhotos,
    isDeletingAllReferences,
  } = useMannequinStudio()

  const initialGender: GenderPreset =
    profile?.gender === 'female' ? 'female' : 'male'
  const initialSystem: SizingSystem =
    profile?.sizing_system === 'US' || profile?.sizing_system === 'EU'
      ? profile.sizing_system
      : 'BR'

  const [gender, setGender] = useState<GenderPreset>(initialGender)
  const [sizingSystem, setSizingSystem] = useState<SizingSystem>(initialSystem)
  const [sizes, setSizes] = useState<DefaultSizes>(() =>
    parseProfileDefaultSizes(profile?.default_sizes, initialGender, initialSystem)
  )
  const [displayName, setDisplayName] = useState<string>(() => {
    if (profile?.display_name) return profile.display_name
    const fallback =
      (user?.user_metadata?.given_name as string | undefined) ||
      (user?.user_metadata?.full_name as string | undefined)?.split(' ')[0] ||
      user?.email?.split('@')[0] ||
      ''
    return fallback
  })

  const [checklistOpen, setChecklistOpen] = useState(false)
  const [uploadingSlot, setUploadingSlot] = useState<ReferencePhotoSlotKey | null>(
    null
  )
  const [deletingSlot, setDeletingSlot] = useState<ReferencePhotoSlotKey | null>(null)
  const [slotMeta, setSlotMeta] = useState<
    Partial<Record<ReferencePhotoSlotKey, string>>
  >({})
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [isSavingProfile, setIsSavingProfile] = useState(false)

  const fileInputRefs = useRef<
    Partial<Record<ReferencePhotoSlotKey, HTMLInputElement | null>>
  >({})

  useEffect(() => {
    if (!profile) return
    const nextGender: GenderPreset = profile.gender === 'female' ? 'female' : 'male'
    const nextSystem: SizingSystem =
      profile.sizing_system === 'US' || profile.sizing_system === 'EU'
        ? profile.sizing_system
        : 'BR'
    setGender(nextGender)
    setSizingSystem(nextSystem)
    setSizes(parseProfileDefaultSizes(profile.default_sizes, nextGender, nextSystem))
    if (profile.display_name) {
      setDisplayName(profile.display_name)
    }
  }, [profile])

  const refPaths = [
    workingMannequin?.ref_full_front_path,
    workingMannequin?.ref_full_side_path,
    workingMannequin?.ref_face_front_path,
    workingMannequin?.ref_face_left45_path,
    workingMannequin?.ref_face_right45_path,
  ]

  const { data: signedUrlMap = {} } = usePrivateSignedUrls(
    'mannequin-refs',
    refPaths,
    urlNonce
  )

  const uploadedCount = countUploadedReferencePhotos(workingMannequin)
  const sizeOptions = getSizeOptionsForGender(gender, sizingSystem)
  const cardPreviewName = extractFirstName(displayName || 'STUDIO')

  /**
   * Switching Male | Female dynamically swaps all 5 SVG pose guides AND applies
   * the corresponding gender's default sizing presets.
   */
  const handleGenderSwitch = (nextGender: GenderPreset) => {
    if (nextGender === gender) return
    setGender(nextGender)
    setSizes(getDefaultSizesForGender(nextGender, sizingSystem))
  }

  const handleSystemSwitch = (nextSystem: SizingSystem) => {
    if (nextSystem === sizingSystem) return
    setSizingSystem(nextSystem)
    setSizes(getDefaultSizesForGender(gender, nextSystem))
  }

  const handleFileSelected = async (
    slotKey: ReferencePhotoSlotKey,
    file: File | undefined
  ) => {
    if (!file) return
    setErrorMessage(null)
    setUploadingSlot(slotKey)
    try {
      const { compression } = await uploadReferencePhoto({ slotKey, file })
      setSlotMeta((prev) => ({
        ...prev,
        [slotKey]: `${formatFileSize(compression.compressedBytes)} · ${compression.width}×${compression.height} WebP`,
      }))
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Failed to compress or upload photo.'
      )
    } finally {
      setUploadingSlot(null)
      const inputEl = fileInputRefs.current[slotKey]
      if (inputEl) inputEl.value = ''
    }
  }

  const handleSlotDelete = async (slotKey: ReferencePhotoSlotKey) => {
    setErrorMessage(null)
    setDeletingSlot(slotKey)
    try {
      await deleteReferencePhoto(slotKey)
      setSlotMeta((prev) => {
        const next = { ...prev }
        delete next[slotKey]
        return next
      })
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Could not delete reference photo.'
      )
    } finally {
      setDeletingSlot(null)
    }
  }

  const handleDeleteAllPhotos = async () => {
    setErrorMessage(null)
    try {
      await deleteAllReferencePhotos()
      setSlotMeta({})
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Could not delete reference photos.'
      )
    }
  }

  const handleSaveAndContinue = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!user) return
    setErrorMessage(null)
    setIsSavingProfile(true)

    try {
      const cleanName = displayName.trim() || extractFirstName(user.email)
      const { error } = await supabase
        .from('profiles')
        .update({
          display_name: cleanName,
          gender,
          sizing_system: sizingSystem,
          default_sizes: {
            tops: sizes.tops,
            bottoms: sizes.bottoms,
            shoes: sizes.shoes,
          },
        })
        .eq('id', user.id)

      if (error) throw new Error(error.message)
      await refreshProfile()
      navigate('/onboarding/style')
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Could not save identity preferences.'
      )
    } finally {
      setIsSavingProfile(false)
    }
  }

  return (
    <form onSubmit={(e) => void handleSaveAndContinue(e)} className="space-y-8">
      <OnboardingHeader
        currentStep={1}
        title="Identity, Sizing & 5 Reference Angles"
        subtitle="Select your mannequin silhouette preset, confirm your Brazilian sizing baseline, and upload 5 private reference photographs to lock your virtual mannequin proportions."
      />

      {errorMessage && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-[10px] border border-drift/30 bg-drift-tint p-4 text-sm text-drift"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 stroke-[1.75]" />
          <span>{errorMessage}</span>
        </div>
      )}

      {/* Top Row: Gender-Adaptive Selector + First Name + BR-First Sizing */}
      <section className="grid grid-cols-1 gap-6 rounded-[12px] border border-hairline bg-surface p-6 lg:grid-cols-12">
        {/* Gender Selector + First Name (5 cols) */}
        <div className="space-y-5 lg:col-span-5">
          <div className="space-y-2">
            <label className="block text-xs font-semibold tracking-[0.08em] text-caption uppercase">
              Mannequin Silhouette &amp; Pose Guides
            </label>
            <div
              role="radiogroup"
              aria-label="Select Male or Female pose guides and sizing presets"
              className="grid grid-cols-2 rounded-[8px] border border-hairline bg-canvas p-1"
            >
              {(['male', 'female'] as const).map((option) => {
                const active = gender === option
                return (
                  <button
                    key={option}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    onClick={() => handleGenderSwitch(option)}
                    className={`h-9 rounded-[6px] text-[13.5px] font-semibold capitalize transition-studio ${
                      active
                        ? 'bg-ink text-on-ink shadow-2xs'
                        : 'text-secondary hover:text-ink'
                    }`}
                  >
                    {option === 'male' ? 'Male' : 'Female'}
                  </button>
                )
              })}
            </div>
            <p className="text-xs text-caption">
              Dynamically updates all 5 pose silhouettes below and {sizingSystem}{' '}
              default size presets.
            </p>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="onboarding-first-name"
                className="text-xs font-semibold tracking-[0.08em] text-caption uppercase"
              >
                First Name (Card Header)
              </label>
              <span className="rounded-full border border-hairline bg-studio-well/70 px-2 py-0.5 text-[10px] font-bold tracking-[0.12em] text-ink uppercase">
                {cardPreviewName}
              </span>
            </div>
            <input
              id="onboarding-first-name"
              type="text"
              required
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              placeholder="Samuel"
              className="h-10 w-full rounded-[8px] border border-hairline bg-canvas px-3.5 text-sm text-ink placeholder:text-caption"
            />
          </div>
        </div>

        {/* Hairline Vertical/Horizontal Divider + BR-First Sizing Presets (7 cols) */}
        <div className="space-y-4 border-t border-hairline pt-5 lg:col-span-7 lg:border-t-0 lg:border-l lg:pt-0 lg:pl-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-xs font-semibold tracking-[0.08em] text-caption uppercase">
                Default Garment Sizing
              </p>
              <p className="text-xs text-secondary">
                Pre-fills store URL variant checks and wardrobe cataloging (Brazilian{' '}
                <span className="font-semibold text-ink">BR</span> default).
              </p>
            </div>

            <div className="inline-flex rounded-[8px] border border-hairline bg-canvas p-0.5 text-xs font-semibold">
              {(['BR', 'US', 'EU'] as const).map((sys) => (
                <button
                  key={sys}
                  type="button"
                  onClick={() => handleSystemSwitch(sys)}
                  className={`h-7 rounded-[6px] px-2.5 transition-studio ${
                    sizingSystem === sys
                      ? 'bg-surface text-ink shadow-2xs'
                      : 'text-caption hover:text-ink'
                  }`}
                >
                  {sys}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            {/* Tops */}
            <div className="space-y-1.5">
              <label
                htmlFor="size-tops"
                className="block text-xs font-medium text-secondary"
              >
                Tops &amp; Outerwear ({sizingSystem})
              </label>
              <select
                id="size-tops"
                value={sizes.tops}
                onChange={(e) =>
                  setSizes((prev) => ({ ...prev, tops: e.target.value }))
                }
                className="tabular-nums h-10 w-full rounded-[8px] border border-hairline bg-canvas px-3 text-sm font-medium text-ink"
              >
                {sizeOptions.tops.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </div>

            {/* Bottoms */}
            <div className="space-y-1.5">
              <label
                htmlFor="size-bottoms"
                className="block text-xs font-medium text-secondary"
              >
                Bottoms ({sizingSystem})
              </label>
              <select
                id="size-bottoms"
                value={sizes.bottoms}
                onChange={(e) =>
                  setSizes((prev) => ({ ...prev, bottoms: e.target.value }))
                }
                className="tabular-nums h-10 w-full rounded-[8px] border border-hairline bg-canvas px-3 text-sm font-medium text-ink"
              >
                {sizeOptions.bottoms.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </div>

            {/* Shoes */}
            <div className="space-y-1.5">
              <label
                htmlFor="size-shoes"
                className="block text-xs font-medium text-secondary"
              >
                Footwear ({sizingSystem})
              </label>
              <select
                id="size-shoes"
                value={sizes.shoes}
                onChange={(e) =>
                  setSizes((prev) => ({ ...prev, shoes: e.target.value }))
                }
                className="tabular-nums h-10 w-full rounded-[8px] border border-hairline bg-canvas px-3 text-sm font-medium text-ink"
              >
                {sizeOptions.shoes.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>
      </section>

      {/* 5 Reference Photo Capture Grid */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5">
            <h2 className="font-editorial text-[26px] leading-tight text-ink">
              5 Identity Reference Photographs
            </h2>
            <Badge variant={uploadedCount === 5 ? 'verified' : 'neutral'}>
              <Camera className="h-3 w-3 stroke-[1.75]" />
              <span className="tabular-nums">
                {uploadedCount} / 5 Angles Uploaded
              </span>
            </Badge>
          </div>

          <button
            type="button"
            onClick={() => setChecklistOpen((prev) => !prev)}
            aria-expanded={checklistOpen}
            className="inline-flex items-center gap-1.5 rounded-full border border-hairline bg-surface px-3 py-1.5 text-xs font-medium text-secondary transition-studio hover:bg-studio-well hover:text-ink"
          >
            <span>Photo Quality Checklist</span>
            {checklistOpen ? (
              <ChevronUp className="h-3.5 w-3.5 stroke-[1.6]" />
            ) : (
              <ChevronDown className="h-3.5 w-3.5 stroke-[1.6]" />
            )}
          </button>
        </div>

        {/* Collapsible Photo Quality Checklist */}
        {checklistOpen && (
          <div className="rounded-[12px] border border-hairline bg-surface p-5">
            <p className="text-xs font-semibold tracking-[0.08em] text-caption uppercase">
              Studio Capture Guidelines for Maximum Identity Fidelity
            </p>
            <ul className="mt-3 grid grid-cols-1 gap-2.5 md:grid-cols-2">
              {QUALITY_CHECKLIST.map((tip) => (
                <li
                  key={tip}
                  className="flex items-start gap-2 text-[13px] leading-snug text-secondary"
                >
                  <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 stroke-[2] text-sage" />
                  <span>{tip}</span>
                </li>
              ))}
            </ul>
          </div>
        )}

        {/* 5-Card Responsive Studio Grid */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
          {REFERENCE_POSE_SLOTS.map((slot) => {
            const storagePath = getReferenceSlotPath(workingMannequin, slot.key)
            const signedUrl = storagePath ? signedUrlMap[storagePath] : null
            const isUploading = uploadingSlot === slot.key
            const isDeleting = deletingSlot === slot.key
            const hint = gender === 'male' ? slot.hintMale : slot.hintFemale

            return (
              <div
                key={slot.key}
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault()
                  const dropped = e.dataTransfer.files?.[0]
                  void handleFileSelected(slot.key, dropped)
                }}
                className="flex flex-col justify-between overflow-hidden rounded-[12px] border border-hairline bg-surface transition-studio hover:border-ink/30"
              >
                {/* Header */}
                <div className="flex items-center justify-between gap-1 border-b border-hairline px-3.5 py-2.5">
                  <span className="text-xs font-semibold text-ink">{slot.title}</span>
                  {storagePath ? (
                    <Badge variant="verified" className="px-2 py-0 text-[10px]">
                      Locked
                    </Badge>
                  ) : (
                    <span className="text-[10px] font-medium tracking-[0.06em] text-caption uppercase">
                      {slot.badge}
                    </span>
                  )}
                </div>

                {/* Cyclorama Preview / Gender-Adaptive Pose Guide Well */}
                <div className="relative flex h-56 flex-col items-center justify-center bg-cyclorama p-3">
                  {isUploading ? (
                    <div className="flex flex-col items-center gap-2 text-center">
                      <Loader2 className="h-5 w-5 animate-spin text-bronze" />
                      <span className="text-[11px] font-medium text-secondary">
                        Compressing WebP &le; 1200px...
                      </span>
                    </div>
                  ) : signedUrl ? (
                    <>
                      <img
                        src={signedUrl}
                        alt={`${slot.title} reference`}
                        className="h-full w-full rounded-[6px] object-contain"
                      />
                      {slotMeta[slot.key] && (
                        <span className="tabular-nums absolute bottom-2 left-2 rounded-full border border-hairline bg-surface/90 px-2 py-0.5 text-[9.5px] font-medium text-secondary backdrop-blur-xs">
                          {slotMeta[slot.key]}
                        </span>
                      )}
                    </>
                  ) : (
                    <button
                      type="button"
                      onClick={() => fileInputRefs.current[slot.key]?.click()}
                      className="group flex h-full w-full flex-col items-center justify-center gap-2 rounded-[8px] border border-dashed border-hairline/90 p-2 text-ink transition-studio hover:bg-surface/40"
                    >
                      <PoseGuideSvg
                        slot={slot.key}
                        gender={gender}
                        className="h-36 w-auto text-ink/80 transition-studio group-hover:text-ink"
                      />
                      <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-ink">
                        <Upload className="h-3 w-3 stroke-[1.75]" />
                        <span>Upload or Drop</span>
                      </span>
                    </button>
                  )}

                  <input
                    ref={(el) => {
                      fileInputRefs.current[slot.key] = el
                    }}
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={(e) =>
                      void handleFileSelected(slot.key, e.target.files?.[0])
                    }
                    className="sr-only"
                    aria-label={`Upload ${slot.title} photograph`}
                  />
                </div>

                {/* Guidance & Per-Slot Actions */}
                <div className="flex flex-1 flex-col justify-between gap-3 p-3.5">
                  <p className="text-[11.5px] leading-relaxed text-secondary">{hint}</p>

                  {storagePath ? (
                    <div className="flex items-center justify-between gap-2 border-t border-hairline pt-2.5">
                      <button
                        type="button"
                        disabled={isUploading || isDeleting}
                        onClick={() => fileInputRefs.current[slot.key]?.click()}
                        className="inline-flex h-7 items-center gap-1 rounded-[6px] border border-hairline bg-canvas px-2.5 text-[11px] font-medium text-ink transition-studio hover:bg-studio-well"
                      >
                        <RefreshCw className="h-3 w-3 stroke-[1.6]" />
                        <span>Replace</span>
                      </button>

                      <button
                        type="button"
                        disabled={isUploading || isDeleting}
                        onClick={() => void handleSlotDelete(slot.key)}
                        aria-label={`Delete ${slot.title} photo`}
                        className="inline-flex h-7 items-center gap-1 rounded-[6px] px-2 text-[11px] font-medium text-drift transition-studio hover:bg-drift-tint"
                      >
                        {isDeleting ? (
                          <Loader2 className="h-3 w-3 animate-spin" />
                        ) : (
                          <Trash2 className="h-3 w-3 stroke-[1.6]" />
                        )}
                        <span>Delete</span>
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      disabled={isUploading}
                      onClick={() => fileInputRefs.current[slot.key]?.click()}
                      className="inline-flex h-8 w-full items-center justify-center gap-1.5 rounded-[8px] border border-hairline bg-canvas text-xs font-medium text-ink transition-studio hover:bg-studio-well"
                    >
                      <Upload className="h-3.5 w-3.5 stroke-[1.6]" />
                      <span>Select Photo</span>
                    </button>
                  )}
                </div>
              </div>
            )
          })}
        </div>
      </section>

      {/* LGPD Privacy & Instant Deletion Guarantee Footer Card */}
      <section className="flex flex-col justify-between gap-4 rounded-[12px] border border-hairline bg-surface p-5 sm:flex-row sm:items-center">
        <div className="flex items-start gap-3">
          <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 stroke-[1.6] text-sage" />
          <div className="space-y-0.5">
            <p className="text-xs font-semibold text-ink">
              LGPD Private Reference Storage (`mannequin-refs`)
            </p>
            <p className="text-xs leading-relaxed text-secondary">
              Photos are compressed client-side to WebP (&le;1200px), encrypted inside your private user folder, accessed only via short-lived signed URLs, never used to train models, and permanently deletable in one tap.
            </p>
          </div>
        </div>

        {uploadedCount > 0 && (
          <Button
            type="button"
            variant="danger"
            size="sm"
            disabled={isDeletingAllReferences}
            onClick={() => void handleDeleteAllPhotos()}
            className="shrink-0"
          >
            {isDeletingAllReferences ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Trash2 className="h-3.5 w-3.5 stroke-[1.6]" />
            )}
            <span>Delete All Photos</span>
          </Button>
        )}
      </section>

      {/* Bottom Step Action Bar */}
      <footer className="flex flex-col-reverse items-stretch justify-between gap-3 border-t border-hairline pt-6 sm:flex-row sm:items-center">
        <p className="text-xs text-caption">
          {uploadedCount === 5
            ? 'All 5 reference angles locked in private storage. Ready for Step 2.'
            : `${5 - uploadedCount} reference angle${
                5 - uploadedCount === 1 ? '' : 's'
              } remaining — you can continue now or finish uploading before Step 3 approval.`}
        </p>

        <Button
          type="submit"
          variant="primary"
          size="lg"
          disabled={isSavingProfile}
        >
          {isSavingProfile && <Loader2 className="h-4 w-4 animate-spin" />}
          <span>Continue to Style &amp; Weekly Schedule</span>
          <ArrowRight className="h-4 w-4 stroke-[1.6]" />
        </Button>
      </footer>
    </form>
  )
}
