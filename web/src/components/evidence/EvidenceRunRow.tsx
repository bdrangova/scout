import type { TestRunSummary } from '@scout/shared'
import { MODE_LABEL } from '@/components/testrun/compare/compare-labels'
import { Tag } from '@/components/ui/tag'
import { runCountsLine } from '@/lib/linked-runs'
import { statusSourceOf, statusWord } from '@/lib/session-status'
import { STATUS_TONE } from '@/lib/status-tone'
import { cn } from '@/lib/utils'

export interface EvidenceRunRowProps {
  run: TestRunSummary
  current: boolean
  onSelect: (id: string) => void
}

/** One test run of the work in the rail: its title, the result line (`2 pass · 1 fail`), the mode chip when the run has one and the review status. The current one is yellow. */
export function EvidenceRunRow({ run, current, onSelect }: EvidenceRunRowProps) {
  const result = runCountsLine(run.counts)
  const status = statusWord(statusSourceOf(run))
  return (
    <li>
      <button
        type="button"
        aria-current={current ? 'true' : undefined}
        aria-label={`${run.title}, ${result}${run.mode ? `, ${MODE_LABEL[run.mode]}` : ''}, ${status}`}
        title={run.title}
        onClick={() => onSelect(run.id)}
        className={cn(
          'flex w-full flex-col gap-1 rounded-xl border-fine border-line bg-surface px-2.5 py-2 text-left text-ink transition-colors hover:bg-hover',
          current && 'border-fill-line bg-yellow text-on-yellow hover:bg-yellow',
        )}
      >
        <span className="truncate text-[13px] font-bold">{run.title}</span>
        <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <span className="text-xs font-semibold tabular-nums">{result}</span>
          {run.mode !== undefined && (
            <Tag size="sm" data-slot="run-mode" title={`Test mode: ${MODE_LABEL[run.mode]}`}>
              {MODE_LABEL[run.mode]}
            </Tag>
          )}
          <Tag size="sm" tone={STATUS_TONE.session(run.status).tone} className="ml-auto">
            {status}
          </Tag>
        </span>
      </button>
    </li>
  )
}
