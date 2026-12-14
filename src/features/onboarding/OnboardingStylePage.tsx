import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Calendar,
  Check,
  Loader2,
  MapPin,
  Plus,
  Search,
  Trash2,
} from 'lucide-react'
import { useAuth } from '@/contexts/AuthContext'
import { supabase } from '@/lib/supabase'
import { OnboardingHeader } from '@/features/onboarding/components/OnboardingHeader'
import { Button } from '@/components/ui/Button'
import type {
  HardConstraints,
  Json,
  TempUnit,
  WeeklySchedulePlace,
} from '@/types/database'

const STYLE_ARCHETYPE_OPTIONS = [
  {
    id: 'Minimalist',
    desc: 'Clean lines, architectural proportions, zero visual clutter',
  },
  {
    id: 'Smart Casual',
    desc: 'Structured overshirts, knit polos, tailored chinos & loafers',
  },
  {
    id: 'Classic Tailored',
    desc: 'Blazers, crisp shirting, pleated wool trousers, timeless drape',
  },
  {
    id: 'Quiet Luxury',
    desc: 'Tonal cashmere/merino textures, understated natural fibers',
  },
  {
    id: 'Contemporary Workwear',
    desc: 'Chore coats, heavy twill, selvedge denim, weather-ready layers',
  },
  {
    id: 'Relaxed Editorial',
    desc: 'Effortless drape, wide-straight silhouettes, layered neutrals',
  },
]

const FIT_OPTIONS = ['Slim', 'Tailored', 'Regular', 'Relaxed'] as const

const PALETTE_OPTIONS = [
  {
    id: 'Neutrals & Monochrome',
    swatches: ['#141413', '#5E5B55', '#CFCBC3', '#FAF9F7'],
  },
  {
    id: 'Earth Tones',
    swatches: ['#4E3D30', '#8C6E54', '#BFA88E', '#E3DACB'],
  },
  {
    id: 'Olive & Sage',
    swatches: ['#333D32', '#5D6B59', '#92A08D', '#DCE0D8'],
  },
  {
    id: 'Navy & Slate',
    swatches: ['#1C2536', '#334155', '#64748B', '#DCE3EA'],
  },
  {
    id: 'Warm Stone & Camel',
    swatches: ['#6B533B', '#A38463', '#D4C3AE', '#F2ECE1'],
  },
  {
    id: 'Crisp High-Contrast',
    swatches: ['#141413', '#2B303A', '#EAE6DF', '#FFFFFF'],
  },
]

const RETAILER_SUGGESTIONS = [
  'Renner',
  'C&A',
  'Zara',
  'Hering',
  'Reserva',
  'Aramis',
  'Richards',
  'Shoulder',
  'Riachuelo',
]

const DAYS_OF_WEEK = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] as const
const TIME_SLOTS = [
  'Morning',
  'Daytime',
  'Evening',
  'Daytime & Evening',
] as const

const DEFAULT_SCHEDULE: WeeklySchedulePlace[] = [
  {
    id: 'home_office',
    label: 'Home Office',
    days: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'],
    time: 'Daytime',
  },
  {
    id: 'school_run',
    label: 'School Run',
    days: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'],
    time: 'Daytime',
  },
  {
    id: 'church',
    label: 'Saturday Church',
    days: ['Sat'],
    time: 'Morning',
  },
  {
    id: 'family_outing',
    label: 'Family Outing',
    days: ['Sat', 'Sun'],
    time: 'Daytime & Evening',
  },
]

const CITY_PRESETS = [
  { label: 'Curitiba, Brazil', lat: -25.4284, lon: -49.2733 },
  { label: 'São Paulo, Brazil', lat: -23.5505, lon: -46.6333 },
  { label: 'Florianópolis, Brazil', lat: -27.5954, lon: -48.548 },
  { label: 'Porto Alegre, Brazil', lat: -30.0346, lon: -51.2177 },
]

interface GeocodingHit {
  id: number
  name: string
  admin1?: string
  country?: string
  latitude: number
  longitude: number
}

function parseHardConstraints(raw: unknown): HardConstraints {
  const defaults: HardConstraints = {
    no_prints: false,
    plain_basics_only: false,
    budget_ceiling_brl: null,
    preferred_stores: ['Renner', 'C&A', 'Zara'],
  }
  if (!raw || typeof raw !== 'object') return defaults
  const obj = raw as Record<string, unknown>
  return {
    no_prints: Boolean(obj.no_prints),
    plain_basics_only: Boolean(obj.plain_basics_only),
    budget_ceiling_brl:
      typeof obj.budget_ceiling_brl === 'number' ? obj.budget_ceiling_brl : null,
    preferred_stores: Array.isArray(obj.preferred_stores)
      ? obj.preferred_stores.filter((s): s is string => typeof s === 'string')
      : defaults.preferred_stores,
  }
}

function parseWeeklySchedule(raw: unknown): WeeklySchedulePlace[] {
  if (!Array.isArray(raw) || raw.length === 0) return DEFAULT_SCHEDULE
  const valid = raw
    .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
    .map((item, index) => ({
      id: typeof item.id === 'string' && item.id ? item.id : `place_${index}`,
      label: typeof item.label === 'string' ? item.label : 'Occasion',
      days: Array.isArray(item.days)
        ? item.days.filter((d): d is string => typeof d === 'string')
        : ['Mon'],
      time: typeof item.time === 'string' ? item.time : 'Daytime',
    }))
  return valid.length > 0 ? valid : DEFAULT_SCHEDULE
}

export function OnboardingStylePage() {
  const { user, profile, refreshProfile } = useAuth()
  const navigate = useNavigate()

  const [archetypes, setArchetypes] = useState<string[]>(
    () => profile?.style_archetypes ?? ['Minimalist', 'Smart Casual']
  )
  const [preferredFit, setPreferredFit] = useState<string>(
    () => profile?.preferred_fit ?? 'Regular'
  )
  const [corePalette, setCorePalette] = useState<string[]>(
    () => profile?.core_palette ?? ['Neutrals & Monochrome', 'Earth Tones']
  )
  const [constraints, setConstraints] = useState<HardConstraints>(() =>
    parseHardConstraints(profile?.hard_constraints)
  )
  const [budgetInput, setBudgetInput] = useState<string>(() =>
    constraints.budget_ceiling_brl !== null
      ? String(constraints.budget_ceiling_brl)
      : ''
  )
  const [customStoreInput, setCustomStoreInput] = useState('')
  const [schedule, setSchedule] = useState<WeeklySchedulePlace[]>(() =>
    parseWeeklySchedule(profile?.weekly_schedule)
  )

  const [weatherCity, setWeatherCity] = useState<string>(
    () => profile?.weather_city ?? 'Curitiba, Brazil'
  )
  const [weatherLat, setWeatherLat] = useState<number>(
    () => profile?.weather_lat ?? -25.4284
  )
  const [weatherLon, setWeatherLon] = useState<number>(
    () => profile?.weather_lon ?? -49.2733
  )
  const [tempUnit, setTempUnit] = useState<TempUnit>(
    () => (profile?.temp_unit === 'F' ? 'F' : 'C')
  )

  const [cityQuery, setCityQuery] = useState('')
  const [cityResults, setCityResults] = useState<GeocodingHit[]>([])
  const [isSearchingCity, setIsSearchingCity] = useState(false)

  const [isSaving, setIsSaving] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)

  useEffect(() => {
    if (!profile) return
    if (profile.style_archetypes?.length) setArchetypes(profile.style_archetypes)
    if (profile.preferred_fit) setPreferredFit(profile.preferred_fit)
    if (profile.core_palette?.length) setCorePalette(profile.core_palette)
    const parsedConstraints = parseHardConstraints(profile.hard_constraints)
    setConstraints(parsedConstraints)
    setBudgetInput(
      parsedConstraints.budget_ceiling_brl !== null
        ? String(parsedConstraints.budget_ceiling_brl)
        : ''
    )
    setSchedule(parseWeeklySchedule(profile.weekly_schedule))
    if (profile.weather_city) setWeatherCity(profile.weather_city)
    if (typeof profile.weather_lat === 'number') setWeatherLat(profile.weather_lat)
    if (typeof profile.weather_lon === 'number') setWeatherLon(profile.weather_lon)
    if (profile.temp_unit === 'F' || profile.temp_unit === 'C') {
      setTempUnit(profile.temp_unit)
    }
  }, [profile])

  const toggleArchetype = (id: string) => {
    setArchetypes((prev) =>
      prev.includes(id)
        ? prev.length > 1
          ? prev.filter((item) => item !== id)
          : prev
        : [...prev, id]
    )
  }

  const togglePalette = (id: string) => {
    setCorePalette((prev) =>
      prev.includes(id)
        ? prev.length > 1
          ? prev.filter((item) => item !== id)
          : prev
        : [...prev, id]
    )
  }

  const toggleStore = (store: string) => {
    setConstraints((prev) => {
      const exists = prev.preferred_stores.includes(store)
      const nextStores = exists
        ? prev.preferred_stores.filter((s) => s !== store)
        : [...prev.preferred_stores, store]
      return { ...prev, preferred_stores: nextStores }
    })
  }

  const handleAddCustomStore = () => {
    const trimmed = customStoreInput.trim()
    if (!trimmed) return
    if (!constraints.preferred_stores.includes(trimmed)) {
      setConstraints((prev) => ({
        ...prev,
        preferred_stores: [...prev.preferred_stores, trimmed],
      }))
    }
    setCustomStoreInput('')
  }

  const handlePlaceChange = (
    id: string,
    updater: (place: WeeklySchedulePlace) => WeeklySchedulePlace
  ) => {
    setSchedule((prev) => prev.map((p) => (p.id === id ? updater(p) : p)))
  }

  const handleAddPlace = () => {
    const newPlace: WeeklySchedulePlace = {
      id: `place_${Date.now()}`,
      label: 'Evening Dinner',
      days: ['Fri', 'Sat'],
      time: 'Evening',
    }
    setSchedule((prev) => [...prev, newPlace])
  }

  const handleRemovePlace = (id: string) => {
    setSchedule((prev) => (prev.length > 1 ? prev.filter((p) => p.id !== id) : prev))
  }

  const handleCityLookup = async () => {
    const q = cityQuery.trim()
    if (q.length < 2) return
    setIsSearchingCity(true)
    try {
      const res = await fetch(
        `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(
          q
        )}&count=5&language=en&format=json`
      )
      if (res.ok) {
        const json = (await res.json()) as { results?: GeocodingHit[] }
        setCityResults(json.results ?? [])
      }
    } catch {
      // Non-blocking fallback: presets remain available offline
    } finally {
      setIsSearchingCity(false)
    }
  }

  const handleSaveAndContinue = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!user) return
    setErrorMessage(null)
    setIsSaving(true)

    try {
      const parsedBudget =
        budgetInput.trim() !== '' && !Number.isNaN(Number(budgetInput))
          ? Math.max(0, Number(budgetInput))
          : null

      const nextConstraints: HardConstraints = {
        ...constraints,
        budget_ceiling_brl: parsedBudget,
      }

      const { error } = await supabase
        .from('profiles')
        .update({
          style_archetypes: archetypes,
          preferred_fit: preferredFit,
          core_palette: corePalette,
          hard_constraints: nextConstraints as unknown as Json,
          weekly_schedule: schedule as unknown as Json,
          weather_city: weatherCity,
          weather_lat: weatherLat,
          weather_lon: weatherLon,
          temp_unit: tempUnit,
        })
        .eq('id', user.id)

      if (error) throw new Error(error.message)
      await refreshProfile()
      navigate('/onboarding/mannequin')
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Failed to save style & schedule.'
      )
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <form onSubmit={(e) => void handleSaveAndContinue(e)} className="space-y-8">
      <OnboardingHeader
        currentStep={2}
        title="Style Direction, Places & Curitiba Weather"
        subtitle="Calibrate how ATELIER composes your daily 3-look trio—balancing your preferred silhouettes, hard wardrobe rules, weekly places, and hourly weather swings."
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

      {/* 1. Style Archetypes & Preferred Fit */}
      <section className="space-y-6 rounded-[12px] border border-hairline bg-surface p-6">
        <div className="space-y-3">
          <div className="flex items-baseline justify-between gap-2">
            <h2 className="font-editorial text-[26px] leading-tight text-ink">
              Style Archetypes
            </h2>
            <span className="text-xs text-caption">Select one or more</span>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {STYLE_ARCHETYPE_OPTIONS.map((opt) => {
              const selected = archetypes.includes(opt.id)
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => toggleArchetype(opt.id)}
                  className={`flex flex-col justify-between rounded-[10px] border p-4 text-left transition-studio ${
                    selected
                      ? 'border-ink bg-studio-well/75'
                      : 'border-hairline bg-canvas/60 hover:bg-studio-well/40'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold text-ink">{opt.id}</span>
                    <span
                      className={`flex h-4 w-4 items-center justify-center rounded-full border ${
                        selected
                          ? 'border-ink bg-ink text-on-ink'
                          : 'border-hairline bg-surface'
                      }`}
                    >
                      {selected && <Check className="h-2.5 w-2.5 stroke-[2.5]" />}
                    </span>
                  </div>
                  <p className="mt-1.5 text-xs leading-relaxed text-secondary">
                    {opt.desc}
                  </p>
                </button>
              )
            })}
          </div>
        </div>

        {/* Preferred Fit */}
        <div className="space-y-2.5 border-t border-hairline pt-5">
          <label className="block text-xs font-semibold tracking-[0.08em] text-caption uppercase">
            Preferred Silhouette Fit
          </label>
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            {FIT_OPTIONS.map((fit) => {
              const active = preferredFit === fit
              return (
                <button
                  key={fit}
                  type="button"
                  onClick={() => setPreferredFit(fit)}
                  className={`h-10 rounded-[8px] border text-sm font-medium transition-studio ${
                    active
                      ? 'border-ink bg-ink text-on-ink'
                      : 'border-hairline bg-canvas text-secondary hover:text-ink'
                  }`}
                >
                  {fit}
                </button>
              )
            })}
          </div>
        </div>
      </section>

      {/* 2. Core Palette & Hard Constraints */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Core Palette (6 cols) */}
        <div className="space-y-4 rounded-[12px] border border-hairline bg-surface p-6 lg:col-span-6">
          <div>
            <h2 className="font-editorial text-[26px] leading-tight text-ink">
              Core Color Palettes
            </h2>
            <p className="mt-0.5 text-xs text-secondary">
              Guides auto-complete pairings when matching owned pieces with store URLs.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {PALETTE_OPTIONS.map((pal) => {
              const selected = corePalette.includes(pal.id)
              return (
                <button
                  key={pal.id}
                  type="button"
                  onClick={() => togglePalette(pal.id)}
                  className={`flex items-center justify-between gap-3 rounded-[10px] border px-3.5 py-3 text-left transition-studio ${
                    selected
                      ? 'border-ink bg-studio-well/75'
                      : 'border-hairline bg-canvas/60 hover:bg-studio-well/40'
                  }`}
                >
                  <span className="text-xs font-semibold text-ink">{pal.id}</span>
                  <span className="flex items-center -space-x-1">
                    {pal.swatches.map((hex) => (
                      <span
                        key={hex}
                        style={{ backgroundColor: hex }}
                        className="h-4 w-4 rounded-full border border-hairline"
                      />
                    ))}
                  </span>
                </button>
              )
            })}
          </div>
        </div>

        {/* Hard Constraints & Preferred Stores (6 cols) */}
        <div className="space-y-5 rounded-[12px] border border-hairline bg-surface p-6 lg:col-span-6">
          <div>
            <h2 className="font-editorial text-[26px] leading-tight text-ink">
              Hard Styling Rules &amp; Retailers
            </h2>
            <p className="mt-0.5 text-xs text-secondary">
              Non-negotiable filters respected by daily styling and try-on checks.
            </p>
          </div>

          <div className="space-y-2.5">
            <label className="flex cursor-pointer items-center justify-between rounded-[8px] border border-hairline bg-canvas px-3.5 py-2.5">
              <div>
                <p className="text-xs font-semibold text-ink">
                  No loud prints or graphic logos
                </p>
                <p className="text-[11px] text-caption">
                  Prioritize solid weaves, subtle melange, and clean textures
                </p>
              </div>
              <input
                type="checkbox"
                checked={constraints.no_prints}
                onChange={(e) =>
                  setConstraints((prev) => ({
                    ...prev,
                    no_prints: e.target.checked,
                  }))
                }
                className="h-4 w-4 accent-[#9B7B56]"
              />
            </label>

            <label className="flex cursor-pointer items-center justify-between rounded-[8px] border border-hairline bg-canvas px-3.5 py-2.5">
              <div>
                <p className="text-xs font-semibold text-ink">
                  Plain timeless basics only
                </p>
                <p className="text-[11px] text-caption">
                  Restrict suggestions to versatile capsule essentials
                </p>
              </div>
              <input
                type="checkbox"
                checked={constraints.plain_basics_only}
                onChange={(e) =>
                  setConstraints((prev) => ({
                    ...prev,
                    plain_basics_only: e.target.checked,
                  }))
                }
                className="h-4 w-4 accent-[#9B7B56]"
              />
            </label>
          </div>

          {/* Per-Item R$ Budget Ceiling */}
          <div className="space-y-1.5">
            <label
              htmlFor="budget-ceiling-brl"
              className="block text-xs font-semibold tracking-[0.08em] text-caption uppercase"
            >
              Optional Per-Item Pix Budget Ceiling (R$)
            </label>
            <div className="relative">
              <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-xs font-semibold text-caption">
                R$
              </span>
              <input
                id="budget-ceiling-brl"
                type="number"
                min={0}
                step={10}
                value={budgetInput}
                onChange={(e) => setBudgetInput(e.target.value)}
                placeholder="No ceiling (e.g. 350)"
                className="tabular-nums h-10 w-full rounded-[8px] border border-hairline bg-canvas pr-3 pl-9 text-sm text-ink placeholder:text-caption"
              />
            </div>
          </div>

          {/* Preferred Retailers */}
          <div className="space-y-2">
            <p className="text-xs font-semibold tracking-[0.08em] text-caption uppercase">
              Preferred Brazilian &amp; Global Stores
            </p>
            <div className="flex flex-wrap gap-1.5">
              {Array.from(
                new Set([...RETAILER_SUGGESTIONS, ...constraints.preferred_stores])
              ).map((store) => {
                const active = constraints.preferred_stores.includes(store)
                return (
                  <button
                    key={store}
                    type="button"
                    onClick={() => toggleStore(store)}
                    className={`rounded-full border px-3 py-1 text-xs font-medium transition-studio ${
                      active
                        ? 'border-ink bg-ink text-on-ink'
                        : 'border-hairline bg-canvas text-secondary hover:text-ink'
                    }`}
                  >
                    {store}
                  </button>
                )
              })}
            </div>

            <div className="flex gap-2 pt-1">
              <input
                type="text"
                value={customStoreInput}
                onChange={(e) => setCustomStoreInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault()
                    handleAddCustomStore()
                  }
                }}
                placeholder="Add another store..."
                className="h-8 flex-1 rounded-[8px] border border-hairline bg-canvas px-3 text-xs text-ink placeholder:text-caption"
              />
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={handleAddCustomStore}
              >
                Add
              </Button>
            </div>
          </div>
        </div>
      </section>

      {/* 3. Editable Places & Weekly Schedule */}
      <section className="space-y-4 rounded-[12px] border border-hairline bg-surface p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <Calendar className="h-4 w-4 stroke-[1.6] text-secondary" />
              <h2 className="font-editorial text-[26px] leading-tight text-ink">
                Places &amp; Weekly Schedule
              </h2>
            </div>
            <p className="mt-0.5 text-xs text-secondary">
              Powers occasion-switcher tabs on your Homepage Daily Trio.
            </p>
          </div>

          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={handleAddPlace}
          >
            <Plus className="h-3.5 w-3.5 stroke-[1.75]" />
            <span>Add Weekly Place</span>
          </Button>
        </div>

        <div className="space-y-3">
          {schedule.map((place) => (
            <div
              key={place.id}
              className="grid grid-cols-1 items-center gap-3 rounded-[10px] border border-hairline bg-canvas/65 p-3.5 lg:grid-cols-12"
            >
              {/* Place Label */}
              <div className="lg:col-span-3">
                <input
                  type="text"
                  value={place.label}
                  onChange={(e) =>
                    handlePlaceChange(place.id, (prev) => ({
                      ...prev,
                      label: e.target.value,
                    }))
                  }
                  aria-label="Occasion or place name"
                  className="h-9 w-full rounded-[8px] border border-hairline bg-surface px-3 text-xs font-semibold text-ink"
                />
              </div>

              {/* Days Selector */}
              <div className="flex flex-wrap items-center gap-1 lg:col-span-5">
                {DAYS_OF_WEEK.map((day) => {
                  const active = place.days.includes(day)
                  return (
                    <button
                      key={day}
                      type="button"
                      onClick={() =>
                        handlePlaceChange(place.id, (prev) => {
                          const exists = prev.days.includes(day)
                          const nextDays = exists
                            ? prev.days.length > 1
                              ? prev.days.filter((d) => d !== day)
                              : prev.days
                            : [...prev.days, day]
                          return { ...prev, days: nextDays }
                        })
                      }
                      className={`h-7 rounded-[6px] border px-2 text-[11px] font-medium transition-studio ${
                        active
                          ? 'border-ink bg-ink text-on-ink'
                          : 'border-hairline bg-surface text-caption hover:text-ink'
                      }`}
                    >
                      {day}
                    </button>
                  )
                })}
              </div>

              {/* Time of Day + Remove */}
              <div className="flex items-center gap-2 lg:col-span-4">
                <select
                  value={place.time}
                  onChange={(e) =>
                    handlePlaceChange(place.id, (prev) => ({
                      ...prev,
                      time: e.target.value,
                    }))
                  }
                  aria-label="Time of day"
                  className="h-9 flex-1 rounded-[8px] border border-hairline bg-surface px-2.5 text-xs font-medium text-ink"
                >
                  {TIME_SLOTS.map((slot) => (
                    <option key={slot} value={slot}>
                      {slot}
                    </option>
                  ))}
                </select>

                <button
                  type="button"
                  disabled={schedule.length <= 1}
                  onClick={() => handleRemovePlace(place.id)}
                  aria-label={`Remove ${place.label}`}
                  className="inline-flex h-9 w-9 items-center justify-center rounded-[8px] text-caption transition-studio hover:bg-drift-tint hover:text-drift disabled:opacity-30"
                >
                  <Trash2 className="h-4 w-4 stroke-[1.6]" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* 4. Curitiba-Grade Weather City Calibration */}
      <section className="space-y-4 rounded-[12px] border border-hairline bg-surface p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <MapPin className="h-4 w-4 stroke-[1.6] text-sage" />
              <h2 className="font-editorial text-[26px] leading-tight text-ink">
                Weather Calibration City
              </h2>
            </div>
            <p className="mt-0.5 text-xs text-secondary">
              Tracks hourly diurnal swings, rain probability, and laundry drying time via Open-Meteo.
            </p>
          </div>

          <div className="inline-flex rounded-[8px] border border-hairline bg-canvas p-0.5 text-xs font-semibold">
            {(['C', 'F'] as const).map((unit) => (
              <button
                key={unit}
                type="button"
                onClick={() => setTempUnit(unit)}
                className={`h-7 rounded-[6px] px-2.5 transition-studio ${
                  tempUnit === unit
                    ? 'bg-surface text-ink shadow-2xs'
                    : 'text-caption hover:text-ink'
                }`}
              >
                °{unit}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          {/* Active City Readout & Presets */}
          <div className="space-y-3 lg:col-span-7">
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-[10px] border border-hairline bg-canvas px-4 py-3">
              <div>
                <p className="text-[11px] font-semibold tracking-[0.08em] text-caption uppercase">
                  Active Studio Location
                </p>
                <p className="text-sm font-semibold text-ink">{weatherCity}</p>
              </div>
              <span className="tabular-nums rounded-full border border-hairline bg-surface px-2.5 py-0.5 text-[11px] text-secondary">
                {weatherLat.toFixed(4)}, {weatherLon.toFixed(4)}
              </span>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {CITY_PRESETS.map((preset) => {
                const active = weatherCity === preset.label
                return (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => {
                      setWeatherCity(preset.label)
                      setWeatherLat(preset.lat)
                      setWeatherLon(preset.lon)
                      setCityResults([])
                    }}
                    className={`rounded-full border px-3 py-1 text-xs font-medium transition-studio ${
                      active
                        ? 'border-ink bg-ink text-on-ink'
                        : 'border-hairline bg-canvas text-secondary hover:text-ink'
                    }`}
                  >
                    {preset.label}
                  </button>
                )
              })}
            </div>
          </div>

          {/* Open-Meteo City Search */}
          <div className="space-y-2 lg:col-span-5">
            <div className="flex gap-2">
              <input
                type="text"
                value={cityQuery}
                onChange={(e) => setCityQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault()
                    void handleCityLookup()
                  }
                }}
                placeholder="Search any city via Open-Meteo..."
                className="h-10 flex-1 rounded-[8px] border border-hairline bg-canvas px-3 text-xs text-ink placeholder:text-caption"
              />
              <Button
                type="button"
                variant="secondary"
                size="md"
                disabled={isSearchingCity}
                onClick={() => void handleCityLookup()}
              >
                {isSearchingCity ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Search className="h-3.5 w-3.5 stroke-[1.6]" />
                )}
                <span>Find</span>
              </Button>
            </div>

            {cityResults.length > 0 && (
              <div className="divide-y divide-hairline overflow-hidden rounded-[8px] border border-hairline bg-canvas">
                {cityResults.map((hit) => {
                  const formatted = [hit.name, hit.admin1, hit.country]
                    .filter(Boolean)
                    .join(', ')
                  return (
                    <button
                      key={hit.id}
                      type="button"
                      onClick={() => {
                        setWeatherCity(formatted)
                        setWeatherLat(hit.latitude)
                        setWeatherLon(hit.longitude)
                        setCityResults([])
                        setCityQuery('')
                      }}
                      className="flex w-full items-center justify-between px-3 py-2 text-left text-xs text-ink transition-studio hover:bg-studio-well"
                    >
                      <span className="truncate font-medium">{formatted}</span>
                      <span className="tabular-nums ml-2 shrink-0 text-[10.5px] text-caption">
                        {hit.latitude.toFixed(2)}, {hit.longitude.toFixed(2)}
                      </span>
                    </button>
                  )
                })}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Footer Actions */}
      <footer className="flex flex-col-reverse items-stretch justify-between gap-3 border-t border-hairline pt-6 sm:flex-row sm:items-center">
        <Button
          type="button"
          variant="secondary"
          size="lg"
          onClick={() => navigate('/onboarding/photos')}
        >
          <ArrowLeft className="h-4 w-4 stroke-[1.6]" />
          <span>Back to Photos &amp; Sizing</span>
        </Button>

        <Button
          type="submit"
          variant="primary"
          size="lg"
          disabled={isSaving}
        >
          {isSaving && <Loader2 className="h-4 w-4 animate-spin" />}
          <span>Continue to Mannequin Review</span>
          <ArrowRight className="h-4 w-4 stroke-[1.6]" />
        </Button>
      </footer>
    </form>
  )
}
