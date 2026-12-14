import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  CloudRain,
  Filter,
  Loader2,
  Plus,
  Search,
  Shirt,
  Sparkles,
  X,
} from 'lucide-react'
import { useWardrobe } from '@/hooks/useWardrobe'
import { WardrobeItemDrawer } from '@/features/wardrobe/components/WardrobeItemDrawer'
import { StudioGarmentSvg } from '@/components/outfit/StudioGarmentSvg'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { formatBrl } from '@/lib/formatters'
import type {
  GarmentCategory,
  LaundryStatus,
  WardrobeItemRow,
} from '@/types/database'

const CATEGORY_TABS: Array<{ value: 'all' | GarmentCategory; label: string }> = [
  { value: 'all', label: 'All' },
  { value: 'outerwear', label: 'Outerwear' },
  { value: 'tops', label: 'Tops' },
  { value: 'bottoms', label: 'Bottoms' },
  { value: 'shoes', label: 'Shoes' },
  { value: 'accessories', label: 'Accessories' },
]

type SortOption = 'recent' | 'brand_asc' | 'most_worn' | 'cpw_asc'

function computeGapInsight(items: WardrobeItemRow[]): {
  headline: string
  subtext: string
  ctaLabel: string
  ctaRoute: string
} {
  if (items.length === 0) {
    return {
      headline: 'Catalog your first 4 wardrobe staples to unlock personal Curitiba styling.',
      subtext:
        'Start with 1 outerwear layer, 1 everyday top, 1 pair of bottoms, and 1 pair of shoes—ATELIER generates clean flat-lay cutouts automatically.',
      ctaLabel: 'Add First Garment',
      ctaRoute: '/wardrobe/new',
    }
  }

  const byCat = {
    outerwear: items.filter((i) => i.category === 'outerwear'),
    tops: items.filter((i) => i.category === 'tops'),
    bottoms: items.filter((i) => i.category === 'bottoms'),
    shoes: items.filter((i) => i.category === 'shoes'),
  }
  const rainReadyOuterwear = byCat.outerwear.filter((i) =>
    (i.weather_tags ?? []).includes('rain')
  )
  const dryingCount = items.filter(
    (i) => i.laundry_status === 'laundry' || i.laundry_status === 'drying'
  ).length

  if (byCat.outerwear.length === 0 || rainReadyOuterwear.length === 0) {
    return {
      headline: `You have ${items.length} owned piece${
        items.length === 1 ? '' : 's'
      }, but zero rain-ready outerwear for Curitiba's sudden afternoon showers.`,
      subtext:
        'Add an existing jacket or test a water-resistant overshirt from Renner, C&A, or Zara directly on your Mannequin v1.',
      ctaLabel: 'Add Outerwear',
      ctaRoute: '/wardrobe/new?category=outerwear',
    }
  }

  if (byCat.shoes.length === 0) {
    return {
      headline: 'Your closet is missing footwear to anchor full head-to-shoe renders.',
      subtext:
        'Add your go-to leather sneakers, loafers, or boots so every Editorial Outfit Card finishes cleanly at the ground plane.',
      ctaLabel: 'Add Footwear',
      ctaRoute: '/wardrobe/new?category=shoes',
    }
  }

  if (byCat.bottoms.length < 2) {
    return {
      headline: `You have ${byCat.tops.length} top${
        byCat.tops.length === 1 ? '' : 's'
      } paired against only ${byCat.bottoms.length} bottom—adding one tailored trouser doubles your weekly rotation.`,
      subtext:
        'Try on a store trouser URL with your existing tops before buying, or catalog another owned pair.',
      ctaLabel: 'Add Bottoms',
      ctaRoute: '/wardrobe/new?category=bottoms',
    }
  }

  if (dryingCount > 0) {
    return {
      headline: `${dryingCount} garment${
        dryingCount === 1 ? ' is' : 's are'
      } currently in laundry or drying and automatically excluded from today's styling.`,
      subtext:
        'Tap any piece below to mark it Clean as soon as it finishes drying in Curitiba humidity.',
      ctaLabel: 'Add Another Piece',
      ctaRoute: '/wardrobe/new',
    }
  }

  return {
    headline: `Your ${items.length}-piece capsule covers every Curitiba layer—ready for 3-look Daily Trios and Store URL pairing.`,
    subtext:
      'Keep wear counts updated to track true cost-per-wear across your owned closet.',
    ctaLabel: 'Try On Store URL',
    ctaRoute: '/try-on',
  }
}

export function WardrobePage() {
  const navigate = useNavigate()
  const {
    items,
    isLoading,
    signedUrlMap,
    setLaundryStatus,
    isUpdatingLaundry,
    logQuickWear,
    deleteItem,
    isDeleting,
  } = useWardrobe()

  const [selectedCategory, setSelectedCategory] = useState<'all' | GarmentCategory>('all')
  const [searchQuery, setSearchQuery] = useState('')
  const [weatherFilter, setWeatherFilter] = useState<string>('all')
  const [brandFilter, setBrandFilter] = useState<string>('all')
  const [sizeFilter, setSizeFilter] = useState<string>('all')
  const [laundryFilter, setLaundryFilter] = useState<'all' | LaundryStatus>('all')
  const [sortBy, setSortBy] = useState<SortOption>('recent')
  const [selectedItemId, setSelectedItemId] = useState<string | null>(null)

  const selectedItem = useMemo(
    () => items.find((i) => i.id === selectedItemId) ?? null,
    [items, selectedItemId]
  )

  const distinctBrands = useMemo(
    () =>
      Array.from(
        new Set(items.map((i) => i.brand?.trim()).filter((b): b is string => Boolean(b)))
      ).sort((a, b) => a.localeCompare(b)),
    [items]
  )

  const distinctSizes = useMemo(
    () =>
      Array.from(
        new Set(items.map((i) => i.size?.trim()).filter((s): s is string => Boolean(s)))
      ).sort(),
    [items]
  )

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    const matches = items.filter((item) => {
      if (selectedCategory !== 'all' && item.category !== selectedCategory) return false
      if (weatherFilter !== 'all' && !(item.weather_tags ?? []).includes(weatherFilter)) {
        return false
      }
      if (brandFilter !== 'all' && (item.brand ?? '') !== brandFilter) return false
      if (sizeFilter !== 'all' && (item.size ?? '') !== sizeFilter) return false
      if (laundryFilter !== 'all' && (item.laundry_status ?? 'clean') !== laundryFilter) {
        return false
      }
      if (q) {
        const haystack = [
          item.name,
          item.brand,
          item.subcategory,
          item.color_name,
          item.store_name,
          item.fabric_notes,
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase()
        if (!haystack.includes(q)) return false
      }
      return true
    })

    return [...matches].sort((a, b) => {
      if (sortBy === 'brand_asc') {
        return (a.brand || 'zzz').localeCompare(b.brand || 'zzz')
      }
      if (sortBy === 'most_worn') {
        return (b.wear_count ?? 0) - (a.wear_count ?? 0)
      }
      if (sortBy === 'cpw_asc') {
        const cpwA =
          a.price_paid && (a.wear_count ?? 0) > 0
            ? a.price_paid / (a.wear_count ?? 1)
            : Number.POSITIVE_INFINITY
        const cpwB =
          b.price_paid && (b.wear_count ?? 0) > 0
            ? b.price_paid / (b.wear_count ?? 1)
            : Number.POSITIVE_INFINITY
        return cpwA - cpwB
      }
      return (b.created_at ?? '').localeCompare(a.created_at ?? '')
    })
  }, [
    items,
    selectedCategory,
    weatherFilter,
    brandFilter,
    sizeFilter,
    laundryFilter,
    searchQuery,
    sortBy,
  ])

  const hasActiveFilters =
    selectedCategory !== 'all' ||
    weatherFilter !== 'all' ||
    brandFilter !== 'all' ||
    sizeFilter !== 'all' ||
    laundryFilter !== 'all' ||
    searchQuery.trim().length > 0

  const cleanCount = items.filter(
    (i) => (i.laundry_status ?? 'clean') === 'clean'
  ).length
  const unavailableCount = items.length - cleanCount
  const gapInsight = useMemo(() => computeGapInsight(items), [items])

  const resetFilters = () => {
    setSelectedCategory('all')
    setSearchQuery('')
    setWeatherFilter('all')
    setBrandFilter('all')
    setSizeFilter('all')
    setLaundryFilter('all')
  }

  return (
    <div className="space-y-8">
      {/* Page Header */}
      <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-[11px] font-semibold tracking-[0.12em] text-caption uppercase">
            Owned Digital Closet · Strictly Separated From Wishlist
          </p>
          <div className="mt-1 flex flex-wrap items-center gap-3">
            <h1 className="font-editorial text-[34px] leading-none text-ink sm:text-[42px]">
              Digital Wardrobe
            </h1>
            <Badge variant="verified">
              <span className="tabular-nums">{cleanCount} Clean</span>
            </Badge>
            {unavailableCount > 0 && (
              <Badge variant="neutral">
                <span className="tabular-nums">
                  {unavailableCount} Laundry / Care
                </span>
              </Badge>
            )}
          </div>
        </div>

        <Button
          variant="primary"
          size="lg"
          onClick={() => navigate('/wardrobe/new')}
        >
          <Plus className="h-4 w-4 stroke-[1.75]" />
          <span>Add Clothing Item</span>
        </Button>
      </header>

      {/* Editorial Serif Gap-Insight Banner */}
      <section className="flex flex-col justify-between gap-4 rounded-[12px] border border-hairline bg-surface p-5 sm:flex-row sm:items-center sm:px-6">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-[10.5px] font-semibold tracking-[0.12em] text-caption uppercase">
            <CloudRain className="h-3.5 w-3.5 stroke-[1.6] text-secondary" />
            <span>Curitiba Wardrobe Insight</span>
          </div>
          <p className="font-editorial text-[22px] leading-snug text-ink sm:text-[25px]">
            {gapInsight.headline}
          </p>
          <p className="text-xs leading-relaxed text-secondary">
            {gapInsight.subtext}
          </p>
        </div>

        <Button
          variant="secondary"
          size="md"
          onClick={() => navigate(gapInsight.ctaRoute)}
          className="shrink-0"
        >
          <Sparkles className="h-3.5 w-3.5 stroke-[1.6]" />
          <span>{gapInsight.ctaLabel}</span>
        </Button>
      </section>

      {/* Category Pills + Search + Filter & Sort Bar */}
      <section className="space-y-4">
        {/* Category Tabs */}
        <div className="flex flex-wrap items-center gap-1.5">
          {CATEGORY_TABS.map((tab) => {
            const active = selectedCategory === tab.value
            const count =
              tab.value === 'all'
                ? items.length
                : items.filter((i) => i.category === tab.value).length
            return (
              <button
                key={tab.value}
                type="button"
                onClick={() => setSelectedCategory(tab.value)}
                className={`inline-flex h-9 items-center gap-1.5 rounded-full border px-3.5 text-xs font-medium transition-studio ${
                  active
                    ? 'border-ink bg-ink text-on-ink'
                    : 'border-hairline bg-surface text-secondary hover:bg-studio-well/60 hover:text-ink'
                }`}
              >
                <span>{tab.label}</span>
                <span
                  className={`tabular-nums text-[10.5px] ${
                    active ? 'opacity-80' : 'text-caption'
                  }`}
                >
                  {count}
                </span>
              </button>
            )
          })}
        </div>

        {/* Search & Structured Filters */}
        <div className="grid grid-cols-1 gap-2.5 md:grid-cols-12">
          <div className="relative md:col-span-4">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 stroke-[1.5] text-icon-muted" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search name, brand, color, fabric..."
              className="h-10 w-full rounded-[8px] border border-hairline bg-surface pr-3 pl-9 text-xs text-ink placeholder:text-caption"
            />
          </div>

          <div className="grid grid-cols-2 gap-2 sm:grid-cols-5 md:col-span-8">
            <select
              aria-label="Filter by weather"
              value={weatherFilter}
              onChange={(e) => setWeatherFilter(e.target.value)}
              className="h-10 rounded-[8px] border border-hairline bg-surface px-2.5 text-xs text-ink"
            >
              <option value="all">All Weather</option>
              <option value="hot">Hot</option>
              <option value="mild">Mild</option>
              <option value="cool">Cool</option>
              <option value="rain">Rain-Ready</option>
            </select>

            <select
              aria-label="Filter by brand"
              value={brandFilter}
              onChange={(e) => setBrandFilter(e.target.value)}
              className="h-10 rounded-[8px] border border-hairline bg-surface px-2.5 text-xs text-ink"
            >
              <option value="all">All Brands</option>
              {distinctBrands.map((b) => (
                <option key={b} value={b}>
                  {b}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter by BR size"
              value={sizeFilter}
              onChange={(e) => setSizeFilter(e.target.value)}
              className="tabular-nums h-10 rounded-[8px] border border-hairline bg-surface px-2.5 text-xs text-ink"
            >
              <option value="all">All BR Sizes</option>
              {distinctSizes.map((s) => (
                <option key={s} value={s}>
                  Size {s}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter by laundry status"
              value={laundryFilter}
              onChange={(e) =>
                setLaundryFilter(e.target.value as 'all' | LaundryStatus)
              }
              className="h-10 rounded-[8px] border border-hairline bg-surface px-2.5 text-xs text-ink"
            >
              <option value="all">All Statuses</option>
              <option value="clean">Clean Only</option>
              <option value="laundry">In Laundry</option>
              <option value="drying">Drying</option>
              <option value="repair">Repair</option>
            </select>

            <select
              aria-label="Sort wardrobe items"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortOption)}
              className="h-10 rounded-[8px] border border-hairline bg-surface px-2.5 text-xs font-medium text-ink"
            >
              <option value="recent">Sort: Recently Added</option>
              <option value="brand_asc">Sort: Brand A–Z</option>
              <option value="most_worn">Sort: Most Worn</option>
              <option value="cpw_asc">Sort: Lowest Cost/Wear</option>
            </select>
          </div>
        </div>

        {hasActiveFilters && (
          <div className="flex items-center justify-between text-xs text-secondary">
            <span className="tabular-nums">
              Showing {filteredItems.length} of {items.length} garments
            </span>
            <button
              type="button"
              onClick={resetFilters}
              className="inline-flex items-center gap-1 font-medium text-ink hover:underline"
            >
              <X className="h-3.5 w-3.5 stroke-[1.6]" />
              <span>Clear Filters</span>
            </button>
          </div>
        )}
      </section>

      {/* 4-Column Digital Wardrobe Grid */}
      {isLoading ? (
        <div className="flex min-h-[280px] flex-col items-center justify-center gap-2.5 rounded-[12px] border border-hairline bg-surface">
          <Loader2 className="h-5 w-5 animate-spin text-bronze" />
          <span className="text-xs text-caption">Loading your digital wardrobe...</span>
        </div>
      ) : filteredItems.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-[12px] border border-dashed border-hairline bg-surface px-6 py-16 text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-full bg-studio-well text-secondary">
            {hasActiveFilters ? (
              <Filter className="h-5 w-5 stroke-[1.5]" />
            ) : (
              <Shirt className="h-5 w-5 stroke-[1.5]" />
            )}
          </div>
          <h2 className="font-editorial mt-4 text-[28px] leading-tight text-ink">
            {hasActiveFilters
              ? 'No garments match these filters'
              : 'Your Digital Wardrobe is Ready'}
          </h2>
          <p className="mt-1.5 max-w-md text-sm text-secondary">
            {hasActiveFilters
              ? 'Try widening your weather, size, or laundry filters to see the rest of your closet.'
              : 'Upload a quick photo or paste a store URL from Renner, C&A, or Zara—ATELIER automatically tags fabrics, hex colors, and generates clean studio flat-lays.'}
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            {hasActiveFilters ? (
              <Button variant="secondary" size="md" onClick={resetFilters}>
                Clear All Filters
              </Button>
            ) : (
              <Button
                variant="primary"
                size="lg"
                onClick={() => navigate('/wardrobe/new')}
              >
                <Plus className="h-4 w-4 stroke-[1.75]" />
                <span>Add Your First Garment</span>
              </Button>
            )}
          </div>
        </div>
      ) : (
        <section className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {filteredItems.map((item) => {
            const flatlayUrl = item.flatlay_image_path
              ? signedUrlMap[item.flatlay_image_path] ?? null
              : null
            const originalUrl = item.original_image_path
              ? signedUrlMap[item.original_image_path] ?? null
              : null
            const previewUrl = flatlayUrl || originalUrl
            const status = (item.laundry_status ?? 'clean') as LaundryStatus
            const wearCount = item.wear_count ?? 0
            const cpw =
              item.price_paid && wearCount > 0 ? item.price_paid / wearCount : null

            return (
              <article
                key={item.id}
                onClick={() => setSelectedItemId(item.id)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault()
                    setSelectedItemId(item.id)
                  }
                }}
                className="group flex flex-col overflow-hidden rounded-[12px] border border-hairline bg-surface shadow-[var(--shadow-card)] transition-studio hover:border-ink/30"
              >
                {/* Studio Flat-Lay Garment Well */}
                <div className="relative flex aspect-square items-center justify-center bg-studio-well p-5">
                  {previewUrl ? (
                    <img
                      src={previewUrl}
                      alt={item.name}
                      loading="lazy"
                      className="h-full w-full object-contain transition-studio group-hover:scale-[1.02]"
                    />
                  ) : (
                    <StudioGarmentSvg
                      category={item.category}
                      accentHex={item.dominant_hex ?? undefined}
                      className="h-24 w-24 text-ink/85"
                    />
                  )}

                  {/* Top-Left Laundry Status Pill */}
                  <div className="absolute top-3 left-3">
                    {status === 'clean' ? (
                      <Badge variant="verified" className="px-2 py-0.5 text-[10px]">
                        Clean
                      </Badge>
                    ) : (
                      <Badge
                        variant="neutral"
                        className="px-2 py-0.5 text-[10px] capitalize"
                      >
                        {status}
                      </Badge>
                    )}
                  </div>

                  {/* Top-Right Dominant Swatch */}
                  {item.dominant_hex && (
                    <span
                      style={{ backgroundColor: item.dominant_hex }}
                      title={item.color_name || item.dominant_hex}
                      className="absolute top-3 right-3 h-4 w-4 rounded-full border border-hairline shadow-2xs"
                    />
                  )}
                </div>

                {/* Quiet Editorial Metadata Footer */}
                <div className="flex flex-1 flex-col justify-between gap-2.5 p-4">
                  <div>
                    <p className="garment-micro-label text-[10px] text-caption">
                      {item.category}
                      {item.size ? ` · BR ${item.size}` : ''}
                    </p>
                    <h3 className="mt-0.5 line-clamp-1 text-sm font-semibold text-ink">
                      {item.name}
                    </h3>
                    <p className="line-clamp-1 text-xs text-secondary">
                      {[item.brand, item.color_name].filter(Boolean).join(' · ') ||
                        'Owned Staple'}
                    </p>
                  </div>

                  <div className="tabular-nums flex items-center justify-between border-t border-hairline pt-2.5 text-[11px] text-caption">
                    <span>
                      {wearCount} {wearCount === 1 ? 'wear' : 'wears'}
                    </span>
                    <span className="font-medium text-secondary">
                      {cpw
                        ? `${formatBrl(cpw)}/wear`
                        : item.price_paid
                          ? formatBrl(item.price_paid)
                          : '—'}
                    </span>
                  </div>
                </div>
              </article>
            )
          })}
        </section>
      )}

      {/* Slide-Over Item Detail Drawer */}
      <WardrobeItemDrawer
        item={selectedItem}
        signedUrlMap={signedUrlMap}
        onClose={() => setSelectedItemId(null)}
        onUpdateLaundry={async (id, status) => {
          await setLaundryStatus({ id, status })
        }}
        onLogWear={async (item) => {
          await logQuickWear(item)
        }}
        onDelete={async (item) => {
          await deleteItem(item)
          setSelectedItemId(null)
        }}
        isUpdatingLaundry={isUpdatingLaundry}
        isDeleting={isDeleting}
      />
    </div>
  )
}
