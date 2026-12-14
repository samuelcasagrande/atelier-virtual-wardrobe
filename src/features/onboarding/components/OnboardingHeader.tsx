import { useNavigate } from 'react-router-dom'
import { Check } from 'lucide-react'

interface OnboardingHeaderProps {
  currentStep: 1 | 2 | 3
  title: string
  subtitle: string
}

const STEPS = [
  { step: 1 as const, label: 'Identity & 5 Photos', path: '/onboarding/photos' },
  { step: 2 as const, label: 'Style & Weekly Schedule', path: '/onboarding/style' },
  { step: 3 as const, label: 'Mannequin Approval', path: '/onboarding/mannequin' },
]

export function OnboardingHeader({
  currentStep,
  title,
  subtitle,
}: OnboardingHeaderProps) {
  const navigate = useNavigate()

  return (
    <header className="space-y-5 border-b border-hairline pb-6">
      {/* 3-Step Editorial Progress Strip */}
      <nav aria-label="Onboarding steps" className="flex flex-wrap items-center gap-2 sm:gap-3">
        {STEPS.map(({ step, label, path }, idx) => {
          const isCompleted = step < currentStep
          const isCurrent = step === currentStep

          return (
            <div key={step} className="flex items-center gap-2 sm:gap-3">
              <button
                type="button"
                onClick={() => navigate(path)}
                className={`inline-flex items-center gap-2 rounded-full border px-3 py-1 text-xs font-medium transition-studio ${
                  isCurrent
                    ? 'border-ink bg-ink text-on-ink'
                    : isCompleted
                      ? 'border-sage/35 bg-sage-tint text-ink hover:border-sage'
                      : 'border-hairline bg-surface text-caption hover:text-ink'
                }`}
              >
                <span
                  className={`flex h-4 w-4 items-center justify-center rounded-full text-[10px] font-bold tabular-nums ${
                    isCurrent
                      ? 'bg-on-ink text-ink'
                      : isCompleted
                        ? 'bg-sage text-on-sage'
                        : 'bg-studio-well text-secondary'
                  }`}
                >
                  {isCompleted ? <Check className="h-2.5 w-2.5 stroke-[2.5]" /> : step}
                </span>
                <span>{label}</span>
              </button>

              {idx < STEPS.length - 1 && (
                <span className="hidden h-px w-5 bg-hairline sm:inline-block" />
              )}
            </div>
          )
        })}
      </nav>

      <div>
        <p className="text-[11px] font-semibold tracking-[0.12em] text-caption uppercase">
          Studio Setup · Step {currentStep} of 3
        </p>
        <h1 className="font-editorial mt-1 text-[34px] leading-[1.12] text-ink sm:text-[42px]">
          {title}
        </h1>
        <p className="mt-1.5 max-w-2xl text-[14.5px] leading-relaxed text-secondary">
          {subtitle}
        </p>
      </div>
    </header>
  )
}
