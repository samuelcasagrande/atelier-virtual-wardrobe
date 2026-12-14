import { useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  Camera,
  Check,
  CheckCircle2,
  Copy,
  Loader2,
  Lock,
  Sparkles,
  Upload,
} from 'lucide-react'
import { useAuth } from '@/contexts/AuthContext'
import { extractFirstName } from '@/lib/formatters'
import {
  countUploadedReferencePhotos,
  getReferenceSlotPath,
  useMannequinStudio,
  type MannequinRenderAngleKey,
} from '@/hooks/useMannequinStudio'
import { usePrivateSignedUrls } from '@/hooks/usePrivateSignedUrls'
import { OnboardingHeader } from '@/features/onboarding/components/OnboardingHeader'
import { REFERENCE_POSE_SLOTS } from '@/features/onboarding/components/PoseGuideSvg'
import { parseProfileDefaultSizes } from '@/features/onboarding/utils/sizingPresets'
import {
  StudioGarmentSvg,
  StudioMannequinFigure,
} from '@/components/outfit/StudioGarmentSvg'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import type { GenderPreset, SizingSystem } from '@/types/database'

const ANGLE_TABS: Array<{ key: MannequinRenderAngleKey; label: string }> = [
  { key: 'front', label: 'Front (0°)' },
  { key: 'angle45', label: '3/4 Angle (45°)' },
  { key: 'side', label: 'Side Profile (90°)' },
]

const STARTER_OUTFIT_PIECES = [
  {
    slot: 'tops' as const,
    label: 'NEUTRAL FITTED TEE',
    hex: '#EAE6DF',
  },
  {
    slot: 'bottoms' as const,
    label: 'TAILORED TROUSERS',
    hex: '#2C3038',
  },
  {
    slot: 'shoes' as const,
    label: 'MINIMAL STUDIO SNEAKERS',
    hex: '#242220',
  },
]

const RETAKE_DIAGNOSTICS = [
  {
    title: 'Wide-angle selfie distortion',
    fix: 'Hold the camera at chest height ~2.5 meters away (or use 1.5x–2x optical lens) so head-to-shoulder ratios stay true.',
  },
  {
    title: 'Loose outerwear hiding proportions',
    fix: 'Re-shoot Full Body Front & Side wearing a fitted tee/tank and straight trousers with shoes fully visible.',
  },
  {
    title: 'Directional shadow or covered jawline',
    fix: 'Face an open daylight window and tuck hair cleanly behind ears on both 45° Face shots.',
  },
]

export function OnboardingMannequinPage() {
  const { user, profile } = useAuth()
  const navigate = useNavigate()
  const {
    workingMannequin,
    urlNonce,
    uploadRenderAngle,
    isUploadingRender,
    approveMannequin,
    isApprovingMannequin,
  } = useMannequinStudio()

  const [selectedAngle, setSelectedAngle] =
    useState<MannequinRenderAngleKey>('front')
  const [showBridgePanel, setShowBridgePanel] = useState(false)
  const [showRetakeGuidance, setShowRetakeGuidance] = useState(false)
  const [copiedPrompt, setCopiedPrompt] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)

  const renderInputRef = useRef<HTMLInputElement | null>(null)

  const gender: GenderPreset = profile?.gender === 'female' ? 'female' : 'male'
  const sizingSystem: SizingSystem =
    profile?.sizing_system === 'US' || profile?.sizing_system === 'EU'
      ? profile.sizing_system
      : 'BR'
  const sizes = parseProfileDefaultSizes(
    profile?.default_sizes,
    gender,
    sizingSystem
  )
  const ownerName = extractFirstName(
    profile?.display_name ||
      (user?.user_metadata?.given_name as string | undefined) ||
      user?.email ||
      'SAMUEL'
  )

  const mannequinVersion = workingMannequin?.version ?? 1
  const uploadedRefCount = countUploadedReferencePhotos(workingMannequin)

  const refPaths = [
    workingMannequin?.ref_full_front_path,
    workingMannequin?.ref_full_side_path,
    workingMannequin?.ref_face_front_path,
    workingMannequin?.ref_face_left45_path,
    workingMannequin?.ref_face_right45_path,
  ]
  const renderPaths = [
    workingMannequin?.render_front_path,
    workingMannequin?.render_angle45_path,
    workingMannequin?.render_side_path,
  ]

  const { data: refSignedUrls = {} } = usePrivateSignedUrls(
    'mannequin-refs',
    refPaths,
    urlNonce
  )
  const { data: renderSignedUrls = {} } = usePrivateSignedUrls(
    'mannequin-renders',
    renderPaths,
    urlNonce
  )

  const activeRenderPath =
    selectedAngle === 'front'
      ? workingMannequin?.render_front_path
      : selectedAngle === 'angle45'
        ? workingMannequin?.render_angle45_path
        : workingMannequin?.render_side_path

  const activeRenderUrl = activeRenderPath
    ? renderSignedUrls[activeRenderPath]
    : null

  const assembledBridgePrompt = [
    `Create a photorealistic, full-body studio virtual mannequin (${selectedAngle.toUpperCase()} view) preserving 100% of the subject's exact facial identity, hair, skin tone, and body proportions from the 5 attached reference photos.`,
    `Subject Calibration: ${gender === 'female' ? 'Female' : 'Male'} silhouette, ${sizingSystem} sizing (Top ${sizes.tops}, Bottom ${sizes.bottoms}, Shoes ${sizes.shoes}), ${profile?.preferred_fit || 'Regular'} fit.`,
    `Starter Studio Outfit: Clean stone-ivory fitted crew tee (#EAE6DF), tailored charcoal straight trousers (#2C3038), minimal dark-espresso leather sneakers (#242220).`,
    `Framing & Lighting: Seamless warm light-stone cyclorama studio backdrop (#E2E1DF), soft diffused editorial studio lighting, full head-to-shoe portrait framing (4:5 aspect) with generous headroom and floor margin—NEVER crop the top of the head or the shoes.`,
  ].join('\n\n')

  const handleCopyPrompt = async () => {
    try {
      await navigator.clipboard.writeText(assembledBridgePrompt)
      setCopiedPrompt(true)
      setTimeout(() => setCopiedPrompt(false), 2200)
    } catch {
      setErrorMessage('Clipboard access was blocked by the browser.')
    }
  }

  const handleRenderUpload = async (file: File | undefined) => {
    if (!file) return
    setErrorMessage(null)
    try {
      await uploadRenderAngle({
        angleKey: selectedAngle,
        fileOrBlob: file,
      })
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Failed to upload studio mannequin render.'
      )
    } finally {
      if (renderInputRef.current) renderInputRef.current.value = ''
    }
  }

  const handleApproveAndEnter = async () => {
    setErrorMessage(null)
    try {
      await approveMannequin(workingMannequin?.id)
      navigate('/')
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Could not approve mannequin.'
      )
    }
  }

  return (
    <div className="space-y-8">
      <OnboardingHeader
        currentStep={3}
        title="Virtual Mannequin Review & Approval Gate"
        subtitle="Inspect your versioned mannequin proportions across Front, 45°, and Side angles on the seamless studio cyclorama before locking Mannequin v1 as your permanent try-on anchor."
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

      {/* Signature 58% / 42% Editorial Review Frame */}
      <section className="overflow-hidden rounded-[12px] border border-hairline bg-surface shadow-[var(--shadow-card)]">
        <div className="grid grid-cols-1 lg:grid-cols-[58%_42%]">
          {/* LEFT ~58%: Seamless Studio Cyclorama (#E2E1DF light / #201F1D dark) */}
          <div className="flex flex-col justify-between border-b border-hairline bg-cyclorama p-5 sm:p-7 lg:border-r lg:border-b-0">
            {/* Top Bar: Identity Anchor Badge + 3-Angle Switcher */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <Badge variant="verified">
                <Lock className="h-3 w-3 stroke-[1.75]" />
                <span>
                  Mannequin v{mannequinVersion} ·{' '}
                  {activeRenderUrl ? 'Studio Render Loaded' : 'Calibrated Studio Anchor'}
                </span>
              </Badge>

              <div
                role="tablist"
                aria-label="Mannequin inspection angle"
                className="inline-flex rounded-full border border-hairline bg-surface/90 p-0.5 text-xs backdrop-blur-xs"
              >
                {ANGLE_TABS.map((tab) => {
                  const active = selectedAngle === tab.key
                  return (
                    <button
                      key={tab.key}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => setSelectedAngle(tab.key)}
                      className={`rounded-full px-3 py-1 font-medium transition-studio ${
                        active
                          ? 'bg-ink text-on-ink'
                          : 'text-secondary hover:text-ink'
                      }`}
                    >
                      {tab.label}
                    </button>
                  )
                })}
              </div>
            </div>

            {/* Full-Body Uncropped Mannequin Stage */}
            <div className="my-6 flex min-h-[420px] items-center justify-center py-2 sm:min-h-[470px]">
              {isUploadingRender ? (
                <div className="flex flex-col items-center gap-2.5">
                  <Loader2 className="h-6 w-6 animate-spin text-bronze" />
                  <span className="text-xs font-medium text-secondary">
                    Encoding &amp; storing private WebP render...
                  </span>
                </div>
              ) : activeRenderUrl ? (
                <img
                  src={activeRenderUrl}
                  alt={`${ownerName} Mannequin v${mannequinVersion} (${selectedAngle})`}
                  className="max-h-[460px] w-auto object-contain select-none"
                />
              ) : (
                <StudioMannequinFigure
                  gender={gender}
                  angle={selectedAngle}
                  outerwearHex="#EAE6DF"
                  topHex="#EAE6DF"
                  bottomHex="#2C3038"
                  shoeHex="#242220"
                  className="h-[420px] w-auto text-ink sm:h-[450px]"
                />
              )}
            </div>

            {/* Cyclorama Bottom Bar: Manual Studio Bridge ($0 Dev Mode) Trigger */}
            <div className="space-y-3 border-t border-hairline/70 pt-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs text-secondary">
                  Uncropped 4:5 cyclorama · Head &amp; shoes preserved
                </span>

                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    type="button"
                    variant="ai"
                    size="sm"
                    onClick={() => setShowBridgePanel((prev) => !prev)}
                  >
                    <Sparkles className="h-3.5 w-3.5 stroke-[1.75]" />
                    <span>
                      {showBridgePanel
                        ? 'Hide Studio Render Bridge'
                        : 'Studio Render Bridge ($0 / Upload)'}
                    </span>
                  </Button>
                </div>
              </div>

              {showBridgePanel && (
                <div className="space-y-3 rounded-[10px] border border-hairline bg-surface p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-xs font-semibold text-ink">
                      Manual Studio Bridge (`RENDER_PROVIDER=manual_bridge`)
                    </p>
                    <Badge variant="neutral">$0 Gemini App Workflow</Badge>
                  </div>

                  <p className="text-xs leading-relaxed text-secondary">
                    Copy the calibrated studio prompt below, paste it with your 5 reference photos into the Gemini app (or upload an existing studio render), and store the resulting PNG/WebP directly in your private <code>mannequin-renders</code> bucket for the{' '}
                    <strong className="text-ink">{selectedAngle}</strong> angle.
                  </p>

                  <pre className="max-h-28 overflow-y-auto rounded-[8px] border border-hairline bg-canvas p-2.5 text-[11px] leading-relaxed whitespace-pre-wrap text-secondary">
                    {assembledBridgePrompt}
                  </pre>

                  <div className="flex flex-wrap items-center gap-2">
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      onClick={() => void handleCopyPrompt()}
                    >
                      {copiedPrompt ? (
                        <Check className="h-3.5 w-3.5 stroke-[2] text-sage" />
                      ) : (
                        <Copy className="h-3.5 w-3.5 stroke-[1.6]" />
                      )}
                      <span>{copiedPrompt ? 'Prompt Copied' : 'Copy Studio Prompt'}</span>
                    </Button>

                    <Button
                      type="button"
                      variant="primary"
                      size="sm"
                      disabled={isUploadingRender}
                      onClick={() => renderInputRef.current?.click()}
                    >
                      <Upload className="h-3.5 w-3.5 stroke-[1.6]" />
                      <span>Upload {selectedAngle} Render</span>
                    </Button>

                    <input
                      ref={renderInputRef}
                      type="file"
                      accept="image/png,image/webp,image/jpeg"
                      onChange={(e) => void handleRenderUpload(e.target.files?.[0])}
                      className="sr-only"
                    />
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* RIGHT ~42%: Verification Summary, Starter Outfit & Approval Gate */}
          <div className="flex flex-col justify-between bg-surface p-5 sm:p-7">
            <div className="space-y-6">
              {/* Bold Centered Uppercase Card Header */}
              <div className="border-b border-hairline pb-4 text-center">
                <p className="text-[10.5px] font-semibold tracking-[0.12em] text-caption uppercase">
                  Identity Anchor Card Header
                </p>
                <h2 className="outfit-card-owner-title mt-1 text-ink">
                  {ownerName}
                </h2>
              </div>

              {/* 5 Reference Photos Provenance Strip */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold tracking-[0.08em] text-caption uppercase">
                    Reference Provenance
                  </span>
                  <span className="tabular-nums text-xs font-semibold text-ink">
                    {uploadedRefCount} / 5 Angles
                  </span>
                </div>

                <div className="grid grid-cols-5 gap-2">
                  {REFERENCE_POSE_SLOTS.map((slot) => {
                    const path = getReferenceSlotPath(workingMannequin, slot.key)
                    const url = path ? refSignedUrls[path] : null
                    return (
                      <button
                        key={slot.key}
                        type="button"
                        onClick={() => navigate('/onboarding/photos')}
                        title={`${slot.title} — click to replace`}
                        className="group flex flex-col items-center gap-1"
                      >
                        <div className="flex h-14 w-full items-center justify-center overflow-hidden rounded-[8px] border border-hairline bg-cyclorama transition-studio group-hover:border-ink/40">
                          {url ? (
                            <img
                              src={url}
                              alt={slot.title}
                              className="h-full w-full object-cover"
                            />
                          ) : (
                            <Camera className="h-4 w-4 stroke-[1.5] text-icon-muted" />
                          )}
                        </div>
                        <span className="line-clamp-1 text-[9.5px] text-caption">
                          {slot.title.replace('Full Body ', '').replace('Face ', '')}
                        </span>
                      </button>
                    )
                  })}
                </div>
              </div>

              {/* Calibration Metadata Summary */}
              <div className="space-y-2 rounded-[10px] border border-hairline bg-canvas/70 p-3.5 text-xs">
                <div className="flex items-center justify-between">
                  <span className="text-caption">Version &amp; Lock Policy</span>
                  <span className="font-semibold text-ink">
                    v{mannequinVersion} (Never silently overwritten)
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-caption">Silhouette &amp; Sizing</span>
                  <span className="tabular-nums font-semibold text-ink capitalize">
                    {gender} · {sizingSystem} {sizes.tops} / {sizes.bottoms} /{' '}
                    {sizes.shoes}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-caption">Style &amp; Fit</span>
                  <span className="truncate pl-4 font-medium text-ink">
                    {(profile?.style_archetypes ?? ['Minimalist']).slice(0, 2).join(', ')} ·{' '}
                    {profile?.preferred_fit || 'Regular'}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-caption">Weather Calibration</span>
                  <span className="font-medium text-ink">
                    {profile?.weather_city || 'Curitiba, Brazil'}
                  </span>
                </div>
              </div>

              {/* Starter Studio Outfit Stack */}
              <div className="space-y-2">
                <p className="text-xs font-semibold tracking-[0.08em] text-caption uppercase">
                  Starter Neutral Studio Outfit
                </p>
                <div className="grid grid-cols-3 gap-2">
                  {STARTER_OUTFIT_PIECES.map((piece) => (
                    <div
                      key={piece.label}
                      className="flex flex-col items-center rounded-[8px] border border-hairline bg-studio-well/65 p-2"
                    >
                      <StudioGarmentSvg
                        category={piece.slot}
                        accentHex={piece.hex}
                        className="h-9 w-9 text-ink"
                      />
                      <span className="garment-micro-label mt-1 line-clamp-1 text-center text-[9.5px] text-secondary">
                        {piece.label}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Approval Gate CTAs & "This doesn't look like me" Escape Hatch */}
            <div className="mt-6 space-y-3 border-t border-hairline pt-5">
              <Button
                type="button"
                variant="primary"
                size="lg"
                disabled={isApprovingMannequin}
                onClick={() => void handleApproveAndEnter()}
                className="w-full"
              >
                {isApprovingMannequin ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <CheckCircle2 className="h-4 w-4 stroke-[1.75]" />
                )}
                <span>
                  Approve Mannequin (v{mannequinVersion}) &amp; Enter Studio
                </span>
              </Button>

              <button
                type="button"
                onClick={() => setShowRetakeGuidance((prev) => !prev)}
                aria-expanded={showRetakeGuidance}
                className="flex w-full items-center justify-center gap-1.5 rounded-[8px] py-1.5 text-xs font-medium text-secondary transition-studio hover:bg-studio-well/60 hover:text-ink"
              >
                <AlertTriangle className="h-3.5 w-3.5 stroke-[1.6] text-drift" />
                <span>&ldquo;This doesn&rsquo;t look like me&rdquo; — Retake guidance</span>
              </button>

              {showRetakeGuidance && (
                <div className="space-y-3 rounded-[10px] border border-drift/25 bg-drift-tint p-4">
                  <p className="text-xs font-semibold text-drift">
                    How to Fix Facial or Proportion Drift Before Locking v{mannequinVersion}
                  </p>
                  <ul className="space-y-2">
                    {RETAKE_DIAGNOSTICS.map((item) => (
                      <li key={item.title} className="text-xs leading-snug text-ink">
                        <strong>{item.title}:</strong>{' '}
                        <span className="text-secondary">{item.fix}</span>
                      </li>
                    ))}
                  </ul>
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    onClick={() => navigate('/onboarding/photos')}
                    className="w-full"
                  >
                    <Camera className="h-3.5 w-3.5 stroke-[1.6]" />
                    <span>Replace Specific Reference Angles</span>
                  </Button>
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Bottom Back Navigation */}
      <footer className="flex items-center justify-between border-t border-hairline pt-5">
        <Button
          type="button"
          variant="secondary"
          size="md"
          onClick={() => navigate('/onboarding/style')}
        >
          <ArrowLeft className="h-4 w-4 stroke-[1.6]" />
          <span>Back to Style &amp; Weekly Schedule</span>
        </Button>

        <span className="text-xs text-caption">
          You can generate a new version (v{mannequinVersion + 1}) anytime in Settings without overwriting v{mannequinVersion}.
        </span>
      </footer>
    </div>
  )
}
