import type { GarmentCategory, GenderPreset } from '@/types/database'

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
  gender?: GenderPreset
  angle?: 'front' | 'angle45' | 'side'
  outerwearHex?: string
  topHex?: string
  bottomHex?: string
  shoeHex?: string
  className?: string
}

/**
 * Full-body architectural mannequin preview framed head-to-shoe with generous
 * cyclorama headroom and footroom so head and shoes never crop.
 * Adapts silhouette & proportions across Male/Female and Front/45°/Side views.
 */
export function StudioMannequinFigure({
  gender = 'male',
  angle = 'front',
  outerwearHex = '#5A5852',
  topHex = '#EAE6DF',
  bottomHex = '#2B303A',
  shoeHex = '#242220',
  className = 'h-full w-auto max-h-full',
}: StudioMannequinFigureProps) {
  if (angle === 'side') {
    return (
      <svg
        viewBox="0 0 220 500"
        fill="none"
        className={className}
        role="img"
        aria-label={`Full-body ${gender} side-profile studio mannequin preview`}
      >
        <ellipse cx="110" cy="474" rx="40" ry="8" fill="currentColor" fillOpacity="0.10" />
        {gender === 'female' && (
          <circle cx="84" cy="54" r="9" fill="#2E2925" />
        )}
        <circle
          cx="108"
          cy="54"
          r="20"
          fill="#C9A98D"
          stroke="currentColor"
          strokeOpacity="0.22"
          strokeWidth="1.2"
        />
        <path
          d="M91 49C93 33 103 29 112 30C121 31 127 38 127 49C121 42 114 40 106 40C99 40 94 43 91 49Z"
          fill="#2E2925"
        />
        <rect x="101" y="72" width="13" height="16" rx="4" fill="#BFA084" />
        <path
          d={
            gender === 'female'
              ? 'M95 88H116C127 104 132 118 128 136C124 154 121 168 127 212H93C89 178 95 154 93 128C91 108 93 96 95 88Z'
              : 'M92 88H119C129 104 132 142 129 214H90C87 168 88 112 92 88Z'
          }
          fill={topHex}
          stroke="currentColor"
          strokeOpacity="0.2"
          strokeWidth="1.2"
        />
        <path
          d="M94 90H116L121 206H97L94 90Z"
          fill={outerwearHex}
          fillOpacity="0.88"
          stroke="currentColor"
          strokeOpacity="0.2"
          strokeWidth="1.2"
        />
        <circle cx="109" cy="212" r="6.5" fill="#C9A98D" />
        <path
          d={
            gender === 'female'
              ? 'M93 212H127C130 248 123 338 120 432H99C97 340 90 250 93 212Z'
              : 'M91 214H128L123 432H98L91 214Z'
          }
          fill={bottomHex}
          stroke="currentColor"
          strokeOpacity="0.24"
          strokeWidth="1.2"
        />
        <path
          d="M98 432H121L139 460C142 464 140 469 135 469H96V432Z"
          fill={shoeHex}
        />
      </svg>
    )
  }

  const transform45 = angle === 'angle45' ? 'translate(8, 0) scale(0.95, 1)' : undefined

  if (gender === 'female') {
    return (
      <svg
        viewBox="0 0 220 500"
        fill="none"
        className={className}
        role="img"
        aria-label="Full-body identity-locked female studio mannequin preview"
      >
        <ellipse cx="110" cy="474" rx="48" ry="8.5" fill="currentColor" fillOpacity="0.10" />
        <g transform={transform45}>
          {/* Hair swept behind shoulders */}
          <path
            d="M89 52C86 72 82 86 78 96H142C138 86 134 72 131 52H89Z"
            fill="#2E2925"
          />
          <ellipse
            cx="110"
            cy="55"
            rx="19"
            ry="20.5"
            fill="#C9A98D"
            stroke="currentColor"
            strokeOpacity="0.22"
            strokeWidth="1.2"
          />
          <path
            d="M92 49C95 34 103 30 110 30C117 30 125 34 128 49C122 42 116 39 110 39C104 39 98 42 92 49Z"
            fill="#2E2925"
          />
          <rect x="104" y="74" width="12" height="16" rx="4" fill="#BFA084" />

          {/* Fitted Top */}
          <path
            d="M86 93L110 88L134 93C131 132 127 154 137 208H83C93 154 89 132 86 93Z"
            fill={topHex}
            stroke="currentColor"
            strokeOpacity="0.2"
            strokeWidth="1.2"
          />

          {/* Tailored Outerwear */}
          <path
            d="M80 94L99 88L102 206H77L65 190L71 114L80 94Z"
            fill={outerwearHex}
            stroke="currentColor"
            strokeOpacity="0.22"
            strokeWidth="1.2"
          />
          <path
            d="M140 94L121 88L118 206H143L155 190L149 114L140 94Z"
            fill={outerwearHex}
            stroke="currentColor"
            strokeOpacity="0.22"
            strokeWidth="1.2"
          />

          <circle cx="69" cy="200" r="6.2" fill="#C9A98D" />
          <circle cx="151" cy="200" r="6.2" fill="#C9A98D" />

          {/* High-waist Tailored Trousers */}
          <path
            d="M82 206H138C144 236 138 326 134 432H115L110 264L105 432H86C82 326 76 236 82 206Z"
            fill={bottomHex}
            stroke="currentColor"
            strokeOpacity="0.24"
            strokeWidth="1.2"
          />

          {/* Footwear */}
          <path
            d="M85 432H104L104 462C104 466 100 469 92 469H79C76 469 75 465 77 461L85 432Z"
            fill={shoeHex}
          />
          <path
            d="M116 432H135L143 461C145 465 144 469 141 469H128C120 469 116 466 116 462L116 432Z"
            fill={shoeHex}
          />
        </g>
      </svg>
    )
  }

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

      <g transform={transform45}>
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
      </g>
    </svg>
  )
}
