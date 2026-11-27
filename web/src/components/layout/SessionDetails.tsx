import type { ReactNode } from 'react'
import { Folder } from 'lucide-react'
import { BranchRef } from '@/components/common/BranchRef'
import { PrReportSummary } from '@/components/prreview/ReportNotice'
import { DiffStats } from '@/components/session/DiffStats'
import { TicketChip } from '@/components/session/TicketChip'
import { Tag } from '@/components/ui/tag'
import { baseTooltip } from '@/lib/branch-tooltip'
import { isTestRunDetail } from '@/lib/detail-kind'
import { repoName } from '@/lib/paths'
import { useSessionContext } from '@/lib/session-context'
import { BarStatus } from './BarStatus'
import { BranchChangedNotice } from './BranchChangedNotice'

function BranchLine({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex min-w-0 items-center gap-1.5">
      <span className="w-[38px] shrink-0 text-[10.5px] font-bold tracking-[.08em] text-ink-muted uppercase">{label}</span>
      {children}
    </div>
  )
}

/**
 * Who this review is about, as the title button's popover shows it: the status with the review's counts, every ticket, the full title, the repository (or a test run's
 * folder, feature and area), the two branches with a notice when the repository moved off the session's branch.
 */
export function SessionDetails() {
  const { detail } = useSessionContext()
  const { manifest } = detail
  const tickets = manifest.tickets.length > 0 && (
    <div role="group" aria-label="Tickets" className="flex flex-wrap items-center gap-2">
      {manifest.tickets.map((ticket) => (
        <TicketChip key={ticket.key} ticket={ticket} />
      ))}
    </div>
  )
  const title = (
    <h2 className="m-0 text-[15px] leading-5 font-bold break-words" title={manifest.title}>
      {manifest.title}
    </h2>
  )

  if (isTestRunDetail(detail)) {
    const { run } = detail.manifest
    const subject = [run.feature, run.area].filter((part): part is string => part !== null && part !== '').join(' · ')
    return (
      <div data-slot="session-details" className="flex flex-col gap-2">
        <BarStatus />
        {tickets}
        {title}
        {subject !== '' && (
          <div className="flex items-center gap-2 text-xs font-semibold text-ink-muted" data-slot="run-subject">
            <Tag tone="info" size="sm">
              Test run
            </Tag>
            <span className="truncate" title={subject}>
              {subject}
            </span>
          </div>
        )}
        <div className="flex min-w-0 items-center gap-1 font-mono text-xs leading-[18px] font-medium" title={`Checkout: ${run.repo}`} aria-label={`Checkout ${repoName(run.repo)}`}>
          <Folder className="size-3.5 shrink-0" aria-hidden />
          <span className="truncate">{repoName(run.repo)}</span>
        </div>
      </div>
    )
  }

  const { tree, manifest: review } = detail
  const branch = tree.branch ?? review.repo.branch
  const baseRef = tree.baseRef || review.repo.baseRef
  return (
    <div data-slot="session-details" className="flex flex-col gap-2">
      <BarStatus />
      {tickets}
      {title}
      <div className="flex items-center gap-2 font-mono text-xs leading-[18px] font-medium">
        <span className="inline-flex min-w-0 items-center gap-1 whitespace-nowrap" title={`Repository: ${review.repo.path}`} aria-label={`Repository ${repoName(review.repo.path)}`}>
          <Folder className="size-3.5 shrink-0" aria-hidden />
          <span className="truncate">{repoName(review.repo.path)}</span>
        </span>
        <DiffStats additions={tree.stats.additions} deletions={tree.stats.deletions} files={tree.stats.files} className="ml-auto text-xs" />
      </div>
      <div className="flex flex-col gap-1.5 text-xs">
        <BranchLine label="into">
          <BranchRef name={baseRef} title={baseTooltip(tree.baseSha, tree.baseVirtual)} className="max-w-full min-w-0" />
        </BranchLine>
        <BranchLine label="from">
          <BranchRef name={branch} className="max-w-full min-w-0" />
        </BranchLine>
      </div>
      <BranchChangedNotice sessionBranch={review.repo.branch} current={tree.branch} />
      <PrReportSummary />
    </div>
  )
}
