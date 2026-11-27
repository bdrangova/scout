import { VERDICT_STYLE, type VerdictKind } from '@/lib/verdict'
import { statusPill } from '@/lib/session-status'
import { STATUS_TONE } from '@/lib/status-tone'
import { cn } from '@/lib/utils'
import { useShellConfig } from './shell-config'
import { useSessionSummary } from './useSessionSummary'

const COUNTS: readonly { kind: Exclude<VerdictKind, 'none'>; label: string }[] = [
  { kind: 'approved', label: 'approved' },
  { kind: 'rejected', label: 'rejected' },
  { kind: 'commented', label: 'commented' },
]

/**
 * The session's state as the first line of the details popover: a small tinted chip with its icon and the short word (Awaiting review, In progress, Ready to send (Ready to copy in a PR review), Changes sent,
 * Updated since sent, Approved), the full wording (with progress and the sent decision) in its tooltip, and beside it how many items are reviewed, approved, rejected and commented.
 */
export function BarStatus() {
  const summary = { ...useSessionSummary(), kind: useShellConfig().kind }
  const { icon: Icon, noticeClass, label } = STATUS_TONE.session(summary.status, summary.kind)
  const { progress, verdicts } = summary
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
      <span
        data-slot="bar-status"
        data-status={summary.status}
        title={statusPill(summary).label}
        className={cn('inline-flex h-6 shrink-0 items-center gap-1.5 rounded-full border px-2 text-[12px] font-bold whitespace-nowrap text-ink', noticeClass)}
      >
        <Icon aria-hidden className="size-3.5 stroke-[2.5]" />
        {label}
      </span>
      <span data-slot="status-counts" className="flex flex-nowrap items-center gap-x-2.5 text-[12.5px] font-bold tabular-nums">
        <span title={`Reviewed ${progress.reviewed} of ${progress.total}`}>
          {progress.reviewed}/{progress.total}
        </span>
        {COUNTS.map(({ kind, label: word }) => {
          const { icon: CountIcon, className, iconClassName } = VERDICT_STYLE[kind]
          return (
            <span key={kind} title={`${verdicts[kind]} ${word}`} className={cn('inline-flex items-center gap-[3px]', className)}>
              <CountIcon aria-hidden className={cn('size-3.5 stroke-[3]', iconClassName)} />
              <span aria-hidden>{verdicts[kind]}</span>
              <span className="sr-only">
                {verdicts[kind]} {word}
              </span>
            </span>
          )
        })}
      </span>
    </div>
  )
}

/** The status word for assistive technology, always mounted in the bar (the details popover is closed most of the time): the screen reader hears it when the state changes. */
export function StatusLive() {
  const { status } = useSessionSummary()
  const { kind } = useShellConfig()
  return (
    <span role="status" className="sr-only">
      {STATUS_TONE.session(status, kind).label}
    </span>
  )
}
