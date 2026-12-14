import type { DefaultSizes, GenderPreset, SizingSystem } from '@/types/database'

export interface SizingOptionsByCategory {
  tops: string[]
  bottoms: string[]
  shoes: string[]
}

const PRESETS: Record<SizingSystem, Record<GenderPreset, DefaultSizes>> = {
  BR: {
    male: { tops: 'M', bottoms: '40', shoes: '41' },
    female: { tops: 'P', bottoms: '38', shoes: '37' },
  },
  US: {
    male: { tops: 'M', bottoms: '32', shoes: '9.5' },
    female: { tops: 'S', bottoms: '6', shoes: '7.5' },
  },
  EU: {
    male: { tops: 'M', bottoms: '48', shoes: '43' },
    female: { tops: 'S', bottoms: '38', shoes: '38' },
  },
}

const OPTIONS: Record<SizingSystem, Record<GenderPreset, SizingOptionsByCategory>> = {
  BR: {
    male: {
      tops: ['PP', 'P', 'M', 'G', 'GG', 'XG'],
      bottoms: ['36', '38', '40', '42', '44', '46', '48'],
      shoes: ['38', '39', '40', '41', '42', '43', '44', '45'],
    },
    female: {
      tops: ['PP', 'P', 'M', 'G', 'GG', 'XG'],
      bottoms: ['34', '36', '38', '40', '42', '44', '46'],
      shoes: ['34', '35', '36', '37', '38', '39', '40', '41'],
    },
  },
  US: {
    male: {
      tops: ['XS', 'S', 'M', 'L', 'XL', 'XXL'],
      bottoms: ['28', '30', '32', '34', '36', '38'],
      shoes: ['7.5', '8', '8.5', '9', '9.5', '10', '10.5', '11', '12'],
    },
    female: {
      tops: ['XXS', 'XS', 'S', 'M', 'L', 'XL'],
      bottoms: ['0', '2', '4', '6', '8', '10', '12', '14'],
      shoes: ['5.5', '6', '6.5', '7', '7.5', '8', '8.5', '9', '9.5'],
    },
  },
  EU: {
    male: {
      tops: ['XS', 'S', 'M', 'L', 'XL', 'XXL'],
      bottoms: ['44', '46', '48', '50', '52', '54'],
      shoes: ['40', '41', '42', '43', '44', '45', '46'],
    },
    female: {
      tops: ['XS', 'S', 'M', 'L', 'XL'],
      bottoms: ['34', '36', '38', '40', '42', '44'],
      shoes: ['36', '37', '38', '39', '40', '41'],
    },
  },
}

export function getDefaultSizesForGender(
  gender: GenderPreset,
  system: SizingSystem = 'BR'
): DefaultSizes {
  return { ...PRESETS[system][gender] }
}

export function getSizeOptionsForGender(
  gender: GenderPreset,
  system: SizingSystem = 'BR'
): SizingOptionsByCategory {
  return OPTIONS[system][gender]
}

export function parseProfileDefaultSizes(
  raw: unknown,
  gender: GenderPreset,
  system: SizingSystem = 'BR'
): DefaultSizes {
  const fallback = getDefaultSizesForGender(gender, system)
  if (!raw || typeof raw !== 'object') return fallback
  const obj = raw as Record<string, unknown>
  return {
    tops: typeof obj.tops === 'string' && obj.tops ? obj.tops : fallback.tops,
    bottoms:
      typeof obj.bottoms === 'string' && obj.bottoms ? obj.bottoms : fallback.bottoms,
    shoes: typeof obj.shoes === 'string' && obj.shoes ? obj.shoes : fallback.shoes,
  }
}
