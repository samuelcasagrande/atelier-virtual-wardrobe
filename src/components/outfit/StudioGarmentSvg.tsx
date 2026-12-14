import type { GarmentCategory } from '@/types/database'

interface StudioGarmentSvgProps {
  category: GarmentCategory
  accentHex?: string
  className?: string
}

/**
 * Clean top-down studio flat-lay vector silhouettes used when an item slot
 * is rendered in showcase mode or awaiting studio cutout generation.
 */
export function StudioGarmentSvg({
  category,
  accentHex,
  className = 'w-12 h-12',
}: StudioGarmentSvgProps) {
  const fill = accentHex || 'currentColor'

  switch (category) {
    case 'outerwear':
      return (
        <svg viewBox="0 0 80 80" fill="none" className={className} aria-hidden="true">
          <path
            d="M27 14L34 11H46L53 14L67 24L61 58L53 57L54 31L51 64H29L26 31L27 57L19 58L13 24L27 14Z"
            fill={fill}
            fillOpacity="0.86"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
          <path
            d="M34 11L40 21L46 11M40 21V64"
            stroke="currentColor"
            strokeWidth="1.25"
            strokeOpacity="0.55"
          />
        </svg>
      )
    case 'tops':
      return (
        <svg viewBox="0 0 80 80" fill="none" className={className} aria-hidden="true">
          <path
            d="M27 16L34 13H46L53 16L66 26L59 38L52 33V63H28V33L21 38L14 26L27 16Z"
            fill={fill}
            fillOpacity="0.88"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
          <path
            d="M34 13C35.5 17.5 44.5 17.5 46 13"
            stroke="currentColor"
            strokeWidth="1.3"
            strokeOpacity="0.55"
          />
        </svg>
      )
    case 'bottoms':
      return (
        <svg viewBox="0 0 80 80" fill="none" className={className} aria-hidden="true">
          <path
            d="M27 13H53L57 67H44.5L40 33L35.5 67H23L27 13Z"
            fill={fill}
            fillOpacity="0.88"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
          <path
            d="M27.5 20H52.5M40 13V28"
            stroke="currentColor"
            strokeWidth="1.2"
            strokeOpacity="0.5"
          />
        </svg>
      )
    case 'shoes':
      return (
        <svg viewBox="0 0 80 80" fill="none" className={className} aria-hidden="true">
          <rect
            x="22"
            y="18"
            width="15"
            height="44"
            rx="7.5"
            fill={fill}
            fillOpacity="0.88"
            stroke="currentColor"
            strokeWidth="1.5"
          />
          <rect
            x="43"
            y="18"
            width="15"
            height="44"
            rx="7.5"
            fill={fill}
            fillOpacity="0.88"
            stroke="currentColor"
            strokeWidth="1.5"
          />
          <path
            d="M25 33H34M46 33H55"
            stroke="currentColor"
            strokeWidth="1.2"
            strokeOpacity="0.55"
          />
        </svg>
      )
    case 'accessories':
      return (
        <svg viewBox="0 0 80 80" fill="none" className={className} aria-hidden="true">
          <circle
            cx="40"
            cy="40"
            r="14"
            fill={fill}
            fillOpacity="0.82"
            stroke="currentColor"
            strokeWidth="1.5"
          />
          <path
            d="M35 14H45L43 26H37L35 14ZM37 54H43L45 66H35L37 54Z"
            fill={fill}
            fillOpacity="0.65"
            stroke="currentColor"
            strokeWidth="1.3"
          />
        </svg>
      )
  }
}

interface StudioMannequinFigureProps {
  outerwearHex?: string
  topHex?: string
  bottomHex?: string
  shoeHex?: string
  className?: string
}

/**
 * Full-body architectural mannequin preview framed head-to-shoe with generous
 * cyclorama headroom and footroom so head and shoes never crop.
 */
export function StudioMannequinFigure({
  outerwearHex = '#5A5852',
  topHex = '#EAE6DF',
  bottomHex = '#2B303A',
  shoeHex = '#242220',
  className = 'h-full w-auto max-h-full',
}: StudioMannequinFigureProps) {
  return (
    <svg
      viewBox="0 0 220 500"
      fill="none"
      className={className}
      role="img"
      aria-label="Full-body identity-locked studio mannequin preview"
    >
      {/* Subtle studio floor contact shadow */}
      <ellipse cx="110" cy="474" rx="52" ry="9" fill="currentColor" fillOpacity="0.10" />

      {/* Head & Neck (Uncropped with top studio margin) */}
      <circle
        cx="110"
        cy="54"
        r="21"
        fill="#C9A98D"
        stroke="currentColor"
        strokeOpacity="0.22"
        strokeWidth="1.2"
      />
      <path
        d="M91 48C92 33 102 28 110 28C119 28 128 34 129 48C124 41 116 39 110 39C103 39 96 41 91 48Z"
        fill="#2E2925"
      />
      <rect x="103" y="73" width="14" height="15" rx="4" fill="#BFA084" />

      {/* Base Shirt Layer */}
      <path
        d="M84 92L110 87L136 92L146 218H74L84 92Z"
        fill={topHex}
        stroke="currentColor"
        strokeOpacity="0.2"
        strokeWidth="1.2"
      />

      {/* Tailored Outerwear / Overshirt Layer */}
      <path
        d="M77 92L98 87L103 214H72L58 196L65 112L77 92Z"
        fill={outerwearHex}
        stroke="currentColor"
        strokeOpacity="0.22"
        strokeWidth="1.2"
      />
      <path
        d="M143 92L122 87L117 214H148L162 196L155 112L143 92Z"
        fill={outerwearHex}
        stroke="currentColor"
        strokeOpacity="0.22"
        strokeWidth="1.2"
      />

      {/* Hands */}
      <circle cx="63" cy="206" r="7" fill="#C9A98D" />
      <circle cx="157" cy="206" r="7" fill="#C9A98D" />

      {/* Tailored Trousers */}
      <path
        d="M75 214H145L140 432H116L110 268L104 432H80L75 214Z"
        fill={bottomHex}
        stroke="currentColor"
        strokeOpacity="0.24"
        strokeWidth="1.2"
      />

      {/* Footwear (Uncropped above 474px floor plane) */}
      <path
        d="M79 432H103L104 462C104 466 99 469 90 469H74C71 469 70 465 72 461L79 432Z"
        fill={shoeHex}
      />
      <path
        d="M117 432H141L148 461C150 465 149 469 146 469H130C121 469 116 466 116 462L117 432Z"
        fill={shoeHex}
      />
    </svg>
  )
}
