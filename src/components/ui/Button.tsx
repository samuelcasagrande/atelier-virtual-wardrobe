import type { ButtonHTMLAttributes, ReactNode } from 'react'

export type ButtonVariant = 'primary' | 'ai' | 'secondary' | 'ghost' | 'danger'
export type ButtonSize = 'sm' | 'md' | 'lg'

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant
  size?: ButtonSize
  children: ReactNode
}

export function Button({
  variant = 'primary',
  size = 'md',
  className = '',
  disabled,
  children,
  ...props
}: ButtonProps) {
  const variantClasses: Record<ButtonVariant, string> = {
    primary:
      'bg-ink text-on-ink border border-ink hover:opacity-92',
    ai: 'bg-bronze text-on-bronze border border-bronze hover:bg-bronze-hover font-semibold',
    secondary:
      'bg-surface text-ink border border-hairline hover:bg-studio-well/70',
    ghost:
      'bg-transparent text-secondary border border-transparent hover:bg-studio-well/60 hover:text-ink',
    danger:
      'bg-drift-tint text-drift border border-drift/30 hover:bg-drift hover:text-white',
  }

  const sizeClasses: Record<ButtonSize, string> = {
    sm: 'h-8 px-3 text-xs rounded-[8px] gap-1.5',
    md: 'h-10 px-4 text-[13.5px] rounded-[8px] gap-2',
    lg: 'h-11 px-5 text-sm rounded-[8px] gap-2.5',
  }

  return (
    <button
      disabled={disabled}
      className={`inline-flex items-center justify-center font-medium transition-studio select-none disabled:opacity-45 disabled:pointer-events-none ${variantClasses[variant]} ${sizeClasses[size]} ${className}`}
      {...props}
    >
      {children}
    </button>
  )
}
