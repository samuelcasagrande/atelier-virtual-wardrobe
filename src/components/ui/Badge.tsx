import type { ReactNode } from 'react'

export type BadgeVariant = 'verified' | 'ai' | 'drift' | 'neutral'

interface BadgeProps {
  variant?: BadgeVariant
  children: ReactNode
  className?: string
}

/**
 * Semantic ATELIER badge:
 * - `verified` (Soft Sage #3D6B59 / #7FB69E): STRICTLY for Identity Locked, In Wardrobe, & Clean states.
 * - `ai` (Editorial Bronze #9B7B56 / #C8A87E with #141413 text): STRICTLY for AI actions/modes.
 * - `drift` (#9E2A2B / #E06D6E): Identity drift or color mismatch flags.
 * - `neutral`: Hairline metadata pill.
 */
export function Badge({ variant = 'neutral', children, className = '' }: BadgeProps) {
  const variantClasses: Record<BadgeVariant, string> = {
    verified:
      'bg-sage text-on-sage border border-transparent',
    ai: 'bg-bronze text-on-bronze border border-transparent font-semibold',
    drift:
      'bg-drift-tint text-drift border border-drift/30',
    neutral:
      'bg-surface text-secondary border border-hairline',
  }

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-medium tracking-[0.04em] ${variantClasses[variant]} ${className}`}
    >
      {children}
    </span>
  )
}
