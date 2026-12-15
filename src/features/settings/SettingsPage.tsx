import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  AlertCircle,
  Camera,
  Check,
  CheckCircle2,
  Download,
  FileJson,
  Loader2,
  Lock,
  LogOut,
  Moon,
  Plus,
  Save,
  ShieldAlert,
  Sun,
  Trash2,
  UserCheck,
} from 'lucide-react'
import { useAuth } from '@/contexts/AuthContext'
import { useTheme } from '@/contexts/ThemeContext'
import { supabase } from '@/lib/supabase'
import { useMannequinStudio } from '@/hooks/useMannequinStudio'
import { usePrivateSignedUrls } from '@/hooks/usePrivateSignedUrls'
import {
  exportAtelierFullZip,
  exportAtelierJsonOnly,
  type ExportProgress,
} from '@/lib/dataExport'
import {
  getDefaultSizesForGender,
  getSizeOptionsForGender,
  parseProfileDefaultSizes,
} from '@/features/onboarding/utils/sizingPresets'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { extractFirstName } from '@/lib/formatters'
import type {
  Database,
  DefaultSizes,
  GenderPreset,
  HardConstraints,
  Json,
  SizingSystem,
  StudioTheme,
  TempUnit,
} from '@/types/database'

type ProfileUpdate = Database['public']['Tables']['profiles']['Update']

type SettingsTab = 'mannequin' | 'style' | 'account' | 'preferences'

const TABS: Array<{ id: SettingsTab; label: string }> = [
  { id: 'mannequin', label: 'Virtual Mannequin' },
  { id: 'style', label: 'Style & Weekly Places' },
  { id: 'account', label: 'Account & Sizing' },
  { id: 'preferences', label: 'App Preferences & Data' },
]

export function SettingsPage() {
  const navigate = useNavigate()
  const {
    user,
    profile,
    refreshProfile,
    syncThemePreference,
    signOut,
  } = useAuth()
  const { theme } = useTheme()
  const {
    mannequins,
    activeMannequin,
    urlNonce,
    approveMannequin,
    isApprovingMannequin,
    deleteAllReferencePhotos,
    isDeletingAllReferences,
  } = useMannequinStudio()

  const [activeTab, setActiveTab] = useState<SettingsTab>('mannequin')

  // Editable Profile State
  const [displayName, setDisplayName] = useState(profile?.display_name ?? '')
  const [gender, setGender] = useState<GenderPreset>(
    profile?.gender === 'female' ? 'female' : 'male'
  )
  const [sizingSystem, setSizingSystem] = useState<SizingSystem>(
    profile?.sizing_system === 'US' || profile?.sizing_system === 'EU'
      ? profile.sizing_system
      : 'BR'
  )
  const [sizes, setSizes] = useState<DefaultSizes>(() =>
    parseProfileDefaultSizes(profile?.default_sizes, gender, sizingSystem)
  )
  const [tempUnit, setTempUnit] = useState<TempUnit>(
    profile?.temp_unit === 'F' ? 'F' : 'C'
  )
  const [preferredFit, setPreferredFit] = useState(profile?.preferred_fit ?? 'Regular')
  const [weatherCity, setWeatherCity] = useState(
    profile?.weather_city ?? 'Curitiba, Brazil'
  )
  const [noPrints, setNoPrints] = useState<boolean>(
    Boolean((profile?.hard_constraints as HardConstraints | null)?.no_prints)
  )
  const [plainBasicsOnly, setPlainBasicsOnly] = useState<boolean>(
    Boolean((profile?.hard_constraints as HardConstraints | null)?.plain_basics_only)
  )
  const [budgetCeiling, setBudgetCeiling] = useState<string>(() => {
    const b = (profile?.hard_constraints as HardConstraints | null)?.budget_ceiling_brl
    return typeof b === 'number' ? String(b) : ''
  })

  const [isSaving, setIsSaving] = useState(false)
  const [confirmDeleteRefs, setConfirmDeleteRefs] = useState(false)
  const [exportProgress, setExportProgress] = useState<ExportProgress | null>(null)
  const [isExportingZip, setIsExportingZip] = useState(false)
  const [statusMessage, setStatusMessage] = useState<string | null>(null)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)

  useEffect(() => {
    if (!profile) return
    const nextGender: GenderPreset = profile.gender === 'female' ? 'female' : 'male'
    const nextSys: SizingSystem =
      profile.sizing_system === 'US' || profile.sizing_system === 'EU'
        ? profile.sizing_system
        : 'BR'
    setDisplayName(profile.display_name ?? '')
    setGender(nextGender)
    setSizingSystem(nextSys)
    setSizes(parseProfileDefaultSizes(profile.default_sizes, nextGender, nextSys))
    setTempUnit(profile.temp_unit === 'F' ? 'F' : 'C')
    setPreferredFit(profile.preferred_fit ?? 'Regular')
    setWeatherCity(profile.weather_city ?? 'Curitiba, Brazil')
    const hc = profile.hard_constraints as HardConstraints | null
    setNoPrints(Boolean(hc?.no_prints))
    setPlainBasicsOnly(Boolean(hc?.plain_basics_only))
    setBudgetCeiling(
      typeof hc?.budget_ceiling_brl === 'number' ? String(hc.budget_ceiling_brl) : ''
    )
  }, [profile])

  const renderPaths = mannequins.map((m) => m.render_front_path)
  const { data: renderSignedUrls = {} } = usePrivateSignedUrls(
    'mannequin-renders',
    renderPaths,
    urlNonce
  )

  const sizeOptions = getSizeOptionsForGender(gender, sizingSystem)
  const maxVersion = mannequins.reduce((m, row) => Math.max(m, row.version), 0)

  const handleSaveProfilePatch = async (patch: ProfileUpdate, message: string) => {
    if (!user) return
    setErrorMessage(null)
    setStatusMessage(null)
    setIsSaving(true)
    try {
      const { error } = await supabase
        .from('profiles')
        .update(patch)
        .eq('id', user.id)
      if (error) throw new Error(error.message)
      await refreshProfile()
      setStatusMessage(message)
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Could not save settings.')
    } finally {
      setIsSaving(false)
    }
  }

  const handleCreateNewMannequinVersion = async () => {
    if (!user) return
    setErrorMessage(null)
    try {
      const nextVersion = maxVersion + 1
      const seedRefs = activeMannequin
        ? {
            ref_full_front_path: activeMannequin.ref_full_front_path,
            ref_full_side_path: activeMannequin.ref_full_side_path,
            ref_face_front_path: activeMannequin.ref_face_front_path,
            ref_face_left45_path: activeMannequin.ref_face_left45_path,
            ref_face_right45_path: activeMannequin.ref_face_right45_path,
          }
        : {}

      const { error } = await supabase.from('mannequins').insert({
        user_id: user.id,
        version: nextVersion,
        is_active: false,
        status: 'draft',
        ...seedRefs,
      })
      if (error) throw new Error(error.message)
      navigate('/onboarding/photos')
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Could not start new mannequin version.'
      )
    }
  }

  const handleExportFullZip = async () => {
    if (!user) return
    setErrorMessage(null)
    setStatusMessage(null)
    setIsExportingZip(true)
    try {
      const { fileCount } = await exportAtelierFullZip(user.id, setExportProgress)
      setStatusMessage(
        `Downloaded ZIP backup containing ${fileCount} files (database JSON + private photos).`
      )
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Failed to build ZIP backup.'
      )
    } finally {
      setIsExportingZip(false)
    }
  }

  const handleExportJson = async () => {
    if (!user) return
    setErrorMessage(null)
    try {
      await exportAtelierJsonOnly(user.id)
      setStatusMessage('Downloaded structured JSON backup.')
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Failed to export JSON backup.'
      )
    }
  }

  const handleDeleteAllRefs = async () => {
    setErrorMessage(null)
    try {
      await deleteAllReferencePhotos()
      setConfirmDeleteRefs(false)
      setStatusMessage(
        'All 5 reference photographs were permanently deleted from private storage (LGPD compliant).'
      )
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Failed to delete reference photos.'
      )
    }
  }

  return (
    <div className="space-y-8">
      {/* Page Header */}
      <header className="space-y-4 border-b border-hairline pb-5">
        <div>
          <p className="text-[11px] font-semibold tracking-[0.12em] text-caption uppercase">
            Studio Configuration · LGPD Data Portability
          </p>
          <h1 className="font-editorial mt-1 text-[34px] leading-tight text-ink sm:text-[42px]">
            Profile, Mannequin &amp; Settings
          </h1>
        </div>

        {/* 4-Tab Bar */}
        <nav
          aria-label="Settings sections"
          className="flex flex-wrap gap-1.5"
        >
          {TABS.map((tab) => {
            const active = activeTab === tab.id
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setActiveTab(tab.id)
                  setStatusMessage(null)
                  setErrorMessage(null)
                }}
                className={`h-9 rounded-full border px-4 text-xs font-medium transition-studio ${
                  active
                    ? 'border-ink bg-ink text-on-ink'
                    : 'border-hairline bg-surface text-secondary hover:bg-studio-well/60 hover:text-ink'
                }`}
              >
                {tab.label}
              </button>
            )
          })}
        </nav>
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

      {/* TAB 1: VIRTUAL MANNEQUIN & VERSION HISTORY */}
      {activeTab === 'mannequin' && (
        <section className="space-y-6">
          {/* Card Header Name Quick Editor */}
          <div className="flex flex-col justify-between gap-4 rounded-[12px] border border-hairline bg-surface p-6 sm:flex-row sm:items-end">
            <div className="flex-1 space-y-1.5">
              <label
                htmlFor="settings-display-name"
                className="block text-xs font-semibold tracking-[0.08em] text-caption uppercase"
              >
                Outfit Card Header Name (Printed Uppercase)
              </label>
              <div className="flex flex-wrap items-center gap-3">
                <input
                  id="settings-display-name"
                  type="text"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  className="h-10 max-w-xs flex-1 rounded-[8px] border border-hairline bg-canvas px-3.5 text-sm text-ink"
                />
                <span className="rounded-full border border-hairline bg-studio-well px-3 py-1 text-xs font-bold tracking-[0.12em] text-ink uppercase">
                  {extractFirstName(displayName)}
                </span>
              </div>
            </div>

            <Button
              type="button"
              variant="primary"
              size="md"
              disabled={isSaving}
              onClick={() =>
                void handleSaveProfilePatch(
                  { display_name: displayName.trim() },
                  'Updated Outfit Card header name.'
                )
              }
            >
              {isSaving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4 stroke-[1.6]" />}
              <span>Save Name</span>
            </Button>
          </div>

          {/* Versioned Mannequin History */}
          <div className="space-y-4 rounded-[12px] border border-hairline bg-surface p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-editorial text-[26px] leading-tight text-ink">
                  Identity-Locked Mannequin Versions
                </h2>
                <p className="mt-0.5 text-xs text-secondary">
                  Mannequins are versioned (v1, v2, ...) and never silently overwritten—switch active versions anytime.
                </p>
              </div>

              <div className="flex flex-wrap gap-2">
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={() => navigate('/onboarding/photos')}
                >
                  <Camera className="h-3.5 w-3.5 stroke-[1.6]" />
                  <span>Manage 5 Reference Photos</span>
                </Button>
                <Button
                  type="button"
                  variant="ai"
                  size="sm"
                  onClick={() => void handleCreateNewMannequinVersion()}
                >
                  <Plus className="h-3.5 w-3.5 stroke-[1.75]" />
                  <span>Create New Version (v{maxVersion + 1})</span>
                </Button>
              </div>
            </div>

            {mannequins.length === 0 ? (
              <div className="rounded-[10px] border border-dashed border-hairline bg-canvas p-8 text-center">
                <p className="text-sm text-secondary">
                  No mannequin versions created yet.
                </p>
                <Button
                  type="button"
                  variant="primary"
                  size="md"
                  onClick={() => navigate('/onboarding/photos')}
                  className="mt-4"
                >
                  Start Mannequin v1 Setup
                </Button>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {mannequins.map((m) => {
                  const previewUrl = m.render_front_path
                    ? renderSignedUrls[m.render_front_path] ?? null
                    : null
                  const refCount = [
                    m.ref_full_front_path,
                    m.ref_full_side_path,
                    m.ref_face_front_path,
                    m.ref_face_left45_path,
                    m.ref_face_right45_path,
                  ].filter(Boolean).length

                  return (
                    <article
                      key={m.id}
                      className={`flex flex-col justify-between overflow-hidden rounded-[12px] border ${
                        m.is_active
                          ? 'border-sage bg-canvas ring-1 ring-sage'
                          : 'border-hairline bg-canvas/60'
                      }`}
                    >
                      <div className="relative flex h-64 items-center justify-center bg-cyclorama p-4">
                        {previewUrl ? (
                          <img
                            src={previewUrl}
                            alt={`Mannequin v${m.version}`}
                            className="h-full w-full object-contain"
                          />
                        ) : (
                          <UserCheck className="h-10 w-10 stroke-[1.4] text-icon-muted" />
                        )}

                        <div className="absolute top-3 left-3">
                          {m.is_active ? (
                            <Badge variant="verified">
                              <Lock className="h-3 w-3 stroke-[1.75]" />
                              <span>Active · v{m.version}</span>
                            </Badge>
                          ) : (
                            <Badge variant="neutral" className="capitalize">
                              v{m.version} · {m.status}
                            </Badge>
                          )}
                        </div>
                      </div>

                      <div className="space-y-3 p-4 text-xs">
                        <div className="flex items-center justify-between text-secondary">
                          <span className="tabular-nums">{refCount} / 5 refs</span>
                          <span>
                            {m.approved_at
                              ? `Approved ${new Date(m.approved_at).toLocaleDateString('pt-BR')}`
                              : 'Draft'}
                          </span>
                        </div>

                        {!m.is_active && (
                          <Button
                            type="button"
                            variant="secondary"
                            size="sm"
                            disabled={isApprovingMannequin}
                            onClick={() => void approveMannequin(m.id)}
                            className="w-full"
                          >
                            Set v{m.version} Active
                          </Button>
                        )}
                      </div>
                    </article>
                  )
                })}
              </div>
            )}
          </div>
        </section>
      )}

      {/* TAB 2: STYLE & WEEKLY PLACES */}
      {activeTab === 'style' && (
        <section className="space-y-6 rounded-[12px] border border-hairline bg-surface p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-editorial text-[26px] leading-tight text-ink">
                Style Rules, Curitiba Weather &amp; Weekly Places
              </h2>
              <p className="mt-0.5 text-xs text-secondary">
                Edit your fit, hard constraints, and Pix ceiling directly, or open the full Step 2 Weekly Schedule editor.
              </p>
            </div>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => navigate('/onboarding/style')}
            >
              Open Full Schedule Editor →
            </Button>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-secondary">
                Preferred Fit
              </label>
              <select
                value={preferredFit}
                onChange={(e) => setPreferredFit(e.target.value)}
                className="h-10 w-full rounded-[8px] border border-hairline bg-canvas px-3 text-sm text-ink"
              >
                {['Slim', 'Tailored', 'Regular', 'Relaxed'].map((fit) => (
                  <option key={fit} value={fit}>
                    {fit}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-secondary">
                Weather City
              </label>
              <input
                type="text"
                value={weatherCity}
                onChange={(e) => setWeatherCity(e.target.value)}
                className="h-10 w-full rounded-[8px] border border-hairline bg-canvas px-3 text-sm text-ink"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-secondary">
                Per-Item Pix Ceiling (R$)
              </label>
              <input
                type="number"
                value={budgetCeiling}
                onChange={(e) => setBudgetCeiling(e.target.value)}
                placeholder="No ceiling"
                className="tabular-nums h-10 w-full rounded-[8px] border border-hairline bg-canvas px-3 text-sm text-ink"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="flex cursor-pointer items-center justify-between rounded-[8px] border border-hairline bg-canvas px-4 py-3 text-xs">
              <span className="font-medium text-ink">No loud prints or graphic logos</span>
              <input
                type="checkbox"
                checked={noPrints}
                onChange={(e) => setNoPrints(e.target.checked)}
                className="h-4 w-4 accent-[#9B7B56]"
              />
            </label>

            <label className="flex cursor-pointer items-center justify-between rounded-[8px] border border-hairline bg-canvas px-4 py-3 text-xs">
              <span className="font-medium text-ink">Plain timeless basics only</span>
              <input
                type="checkbox"
                checked={plainBasicsOnly}
                onChange={(e) => setPlainBasicsOnly(e.target.checked)}
                className="h-4 w-4 accent-[#9B7B56]"
              />
            </label>
          </div>

          <div className="flex justify-end border-t border-hairline pt-4">
            <Button
              type="button"
              variant="primary"
              size="md"
              disabled={isSaving}
              onClick={() => {
                const existingHc =
                  (profile?.hard_constraints as HardConstraints | null) ?? {
                    no_prints: false,
                    plain_basics_only: false,
                    budget_ceiling_brl: null,
                    preferred_stores: ['Renner', 'C&A', 'Zara'],
                  }
                const nextHc: HardConstraints = {
                  ...existingHc,
                  no_prints: noPrints,
                  plain_basics_only: plainBasicsOnly,
                  budget_ceiling_brl:
                    budgetCeiling.trim() !== '' && !Number.isNaN(Number(budgetCeiling))
                      ? Number(budgetCeiling)
                      : null,
                }
                void handleSaveProfilePatch(
                  {
                    preferred_fit: preferredFit,
                    weather_city: weatherCity.trim() || 'Curitiba, Brazil',
                    hard_constraints: nextHc as unknown as Json,
                  },
                  'Saved style rules and weather preferences.'
                )
              }}
            >
              {isSaving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4 stroke-[1.6]" />}
              <span>Save Style Settings</span>
            </Button>
          </div>
        </section>
      )}

      {/* TAB 3: ACCOUNT & SIZING */}
      {activeTab === 'account' && (
        <section className="space-y-6 rounded-[12px] border border-hairline bg-surface p-6">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-hairline pb-4">
            <div>
              <h2 className="font-editorial text-[26px] leading-tight text-ink">
                Account &amp; Brazilian Sizing Defaults
              </h2>
              <p className="text-xs text-secondary">
                Signed in as <strong className="text-ink">{user?.email}</strong>
              </p>
            </div>

            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => void signOut()}
            >
              <LogOut className="h-3.5 w-3.5 stroke-[1.6]" />
              <span>Sign Out</span>
            </Button>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-secondary">
                Mannequin Silhouette
              </label>
              <select
                value={gender}
                onChange={(e) => {
                  const nextG = e.target.value as GenderPreset
                  setGender(nextG)
                  setSizes(getDefaultSizesForGender(nextG, sizingSystem))
                }}
                className="h-10 w-full rounded-[8px] border border-hairline bg-canvas px-3 text-sm text-ink"
              >
                <option value="male">Male</option>
                <option value="female">Female</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-secondary">
                Sizing System
              </label>
              <select
                value={sizingSystem}
                onChange={(e) => {
                  const nextSys = e.target.value as SizingSystem
                  setSizingSystem(nextSys)
                  setSizes(getDefaultSizesForGender(gender, nextSys))
                }}
                className="h-10 w-full rounded-[8px] border border-hairline bg-canvas px-3 text-sm text-ink"
              >
                <option value="BR">BR (Brazil Default)</option>
                <option value="US">US</option>
                <option value="EU">EU</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-secondary">
                Temperature Unit
              </label>
              <select
                value={tempUnit}
                onChange={(e) => setTempUnit(e.target.value as TempUnit)}
                className="h-10 w-full rounded-[8px] border border-hairline bg-canvas px-3 text-sm text-ink"
              >
                <option value="C">Celsius (°C)</option>
                <option value="F">Fahrenheit (°F)</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-secondary">
                Tops ({sizingSystem})
              </label>
              <select
                value={sizes.tops}
                onChange={(e) => setSizes((p) => ({ ...p, tops: e.target.value }))}
                className="tabular-nums h-10 w-full rounded-[8px] border border-hairline bg-canvas px-3 text-sm text-ink"
              >
                {sizeOptions.tops.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-secondary">
                Bottoms ({sizingSystem})
              </label>
              <select
                value={sizes.bottoms}
                onChange={(e) => setSizes((p) => ({ ...p, bottoms: e.target.value }))}
                className="tabular-nums h-10 w-full rounded-[8px] border border-hairline bg-canvas px-3 text-sm text-ink"
              >
                {sizeOptions.bottoms.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-secondary">
                Footwear ({sizingSystem})
              </label>
              <select
                value={sizes.shoes}
                onChange={(e) => setSizes((p) => ({ ...p, shoes: e.target.value }))}
                className="tabular-nums h-10 w-full rounded-[8px] border border-hairline bg-canvas px-3 text-sm text-ink"
              >
                {sizeOptions.shoes.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex justify-end border-t border-hairline pt-4">
            <Button
              type="button"
              variant="primary"
              size="md"
              disabled={isSaving}
              onClick={() =>
                void handleSaveProfilePatch(
                  {
                    gender,
                    sizing_system: sizingSystem,
                    temp_unit: tempUnit,
                    default_sizes: sizes as unknown as Json,
                  },
                  'Saved account & Brazilian sizing defaults.'
                )
              }
            >
              {isSaving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4 stroke-[1.6]" />}
              <span>Save Sizing Defaults</span>
            </Button>
          </div>
        </section>
      )}

      {/* TAB 4: APP PREFERENCES, DATA PORTABILITY (JSON + ZIP) & LGPD DELETION */}
      {activeTab === 'preferences' && (
        <section className="space-y-6">
          {/* Warm Alabaster ⇄ Obsidian Night Studio Theme */}
          <div className="space-y-4 rounded-[12px] border border-hairline bg-surface p-6">
            <div>
              <h2 className="font-editorial text-[26px] leading-tight text-ink">
                Studio Appearance
              </h2>
              <p className="mt-0.5 text-xs text-secondary">
                Persisted to your profile and applied across every Editorial Outfit Card and PNG export.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              {(
                [
                  {
                    id: 'alabaster' as StudioTheme,
                    label: 'Warm Alabaster Studio',
                    subtitle: 'Default daylight studio (#FAF9F7 canvas · #E2E1DF cyclorama)',
                    icon: Sun,
                    swatchBg: '#FAF9F7',
                    swatchWell: '#E2E1DF',
                    swatchText: '#141413',
                  },
                  {
                    id: 'obsidian' as StudioTheme,
                    label: 'Obsidian Night',
                    subtitle: 'Low-glare evening studio (#141413 canvas · #201F1D cyclorama)',
                    icon: Moon,
                    swatchBg: '#141413',
                    swatchWell: '#201F1D',
                    swatchText: '#F2F0EC',
                  },
                ] as const
              ).map((opt) => {
                const Icon = opt.icon
                const active = theme === opt.id
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => void syncThemePreference(opt.id)}
                    className={`flex items-center justify-between gap-4 rounded-[12px] border p-4 text-left transition-studio ${
                      active
                        ? 'border-ink bg-studio-well/65 ring-1 ring-ink'
                        : 'border-hairline bg-canvas/60 hover:border-ink/35'
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      <div
                        style={{
                          backgroundColor: opt.swatchBg,
                          color: opt.swatchText,
                        }}
                        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[8px] border border-hairline"
                      >
                        <Icon className="h-4 w-4 stroke-[1.6]" />
                      </div>
                      <div>
                        <p className="text-sm font-semibold text-ink">{opt.label}</p>
                        <p className="mt-0.5 text-xs text-secondary">{opt.subtitle}</p>
                      </div>
                    </div>
                    {active && <Check className="h-4 w-4 shrink-0 text-sage" />}
                  </button>
                )
              })}
            </div>
          </div>

          {/* One-Tap JSON + Photo ZIP Data Export */}
          <div className="space-y-4 rounded-[12px] border border-hairline bg-surface p-6">
            <div>
              <h2 className="font-editorial text-[26px] leading-tight text-ink">
                One-Tap Data Portability (JSON + Photo ZIP)
              </h2>
              <p className="mt-0.5 text-xs text-secondary">
                Export your complete wardrobe, wishlist, mannequins, saved looks, wear logs, and all private images in a single portable archive—zero lock-in.
              </p>
            </div>

            {isExportingZip && exportProgress && (
              <div className="rounded-[8px] border border-hairline bg-canvas px-4 py-3 text-xs text-secondary">
                <div className="flex items-center gap-2 font-medium text-ink">
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-bronze" />
                  <span>
                    {exportProgress.phase === 'fetching_records' &&
                      'Exporting Postgres tables...'}
                    {exportProgress.phase === 'downloading_photos' &&
                      `Downloading private studio photos (${exportProgress.completed} / ${exportProgress.total})...`}
                    {exportProgress.phase === 'building_zip' &&
                      'Packaging atelier-backup.zip...'}
                  </span>
                </div>
              </div>
            )}

            <div className="flex flex-wrap gap-3">
              <Button
                type="button"
                variant="primary"
                size="md"
                disabled={isExportingZip}
                onClick={() => void handleExportFullZip()}
              >
                {isExportingZip ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Download className="h-4 w-4 stroke-[1.6]" />
                )}
                <span>Export Full Backup (JSON + Photos ZIP)</span>
              </Button>

              <Button
                type="button"
                variant="secondary"
                size="md"
                disabled={isExportingZip}
                onClick={() => void handleExportJson()}
              >
                <FileJson className="h-4 w-4 stroke-[1.6]" />
                <span>Download JSON Only</span>
              </Button>
            </div>
          </div>

          {/* LGPD Instant Reference Photo Deletion */}
          <div className="space-y-3 rounded-[12px] border border-drift/25 bg-drift-tint p-6">
            <div className="flex items-start gap-3">
              <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 stroke-[1.6] text-drift" />
              <div className="space-y-1">
                <h3 className="text-sm font-semibold text-drift">
                  LGPD Instant Reference Photo Deletion
                </h3>
                <p className="text-xs leading-relaxed text-ink">
                  Permanently wipe all 5 uploaded reference photos from your private <code>mannequin-refs</code> bucket across every mannequin version. Approved studio renders and your wardrobe stay intact.
                </p>
              </div>
            </div>

            {confirmDeleteRefs ? (
              <div className="flex flex-wrap items-center gap-2 pt-1">
                <Button
                  type="button"
                  variant="danger"
                  size="sm"
                  disabled={isDeletingAllReferences}
                  onClick={() => void handleDeleteAllRefs()}
                >
                  {isDeletingAllReferences && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  <span>Confirm Permanent Photo Wipe</span>
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={() => setConfirmDeleteRefs(false)}
                >
                  Cancel
                </Button>
              </div>
            ) : (
              <Button
                type="button"
                variant="danger"
                size="sm"
                onClick={() => setConfirmDeleteRefs(true)}
              >
                <Trash2 className="h-3.5 w-3.5 stroke-[1.6]" />
                <span>Delete All Reference Photos</span>
              </Button>
            )}
          </div>
        </section>
      )}
    </div>
  )
}
