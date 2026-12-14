import { useNavigate } from 'react-router-dom'
import { ArrowLeft, CheckCircle2 } from 'lucide-react'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'

interface PhaseRoutePreviewProps {
  phaseLabel: string
  eyebrow: string
  title: string
  description: string
  highlights: string[]
}

/**
 * Clean editorial route shell for Phases 2–6 destinations so every link in the
 * Phase 1 desktop/mobile navigation shell resolves cleanly under HashRouter.
 */
export function PhaseRoutePreview({
  phaseLabel,
  eyebrow,
  title,
  description,
  highlights,
}: PhaseRoutePreviewProps) {
  const navigate = useNavigate()

  return (
    <div className="mx-auto max-w-3xl py-6">
      <div className="rounded-[12px] border border-hairline bg-surface p-6 sm:p-10 shadow-[var(--shadow-card)]">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-[11px] font-semibold tracking-[0.12em] text-caption uppercase">
            {eyebrow}
          </span>
          <Badge variant="neutral">{phaseLabel}</Badge>
        </div>

        <h1 className="font-editorial mt-3 text-[34px] leading-tight text-ink sm:text-[40px]">
          {title}
        </h1>
        <p className="mt-2.5 text-[15px] leading-relaxed text-secondary">{description}</p>

        <div className="mt-6 border-t border-hairline pt-5">
          <p className="text-xs font-semibold tracking-[0.08em] text-caption uppercase">
            Scheduled Studio Capabilities
          </p>
          <ul className="mt-3 space-y-2.5">
            {highlights.map((item) => (
              <li key={item} className="flex items-start gap-2.5 text-sm text-ink">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 stroke-[1.6] text-sage" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="mt-8 flex flex-wrap items-center gap-3">
          <Button variant="secondary" size="md" onClick={() => navigate('/')}>
            <ArrowLeft className="h-4 w-4 stroke-[1.6]" />
            <span>Back to Studio Home</span>
          </Button>
        </div>
      </div>
    </div>
  )
}
