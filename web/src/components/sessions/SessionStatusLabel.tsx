import type { SessionStatus } from '@scout/shared'
import { STATUS_TONE } from '@/lib/status-tone'
import { cn } from '@/lib/utils'

/** Shared dashboard status mark: the same shape, wording, and color in cards and filters. */
export function SessionStatusLabel({ status, kind, className }: { status: SessionStatus; kind?: string | undefined; className?: string }) {
  const spec = STATUS_TONE.session(status, kind)
  const Icon = spec.icon
  return <span role="status" aria-label={spec.label} data-status={status} className={cn('inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap text-xs font-semibold', spec.textClass, className)}><Icon aria-hidden className="size-3.5 shrink-0" />{spec.label}</span>
}
