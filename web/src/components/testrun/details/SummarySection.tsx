import type { TestRunDetail } from '@scout/shared'
import { RunSummaryPanel } from '@/components/submit/RunSummaryPanel'
import { RunNotices } from '../RunNotices'
import { RunStatsHeader } from '../RunStatsHeader'

/** The run at a glance: the scenarios by status, what the index warns about and the run's own summary text. */
export function SummarySection({ detail }: { detail: TestRunDetail }) {
  return (
    <div className="flex flex-col gap-4">
      <RunStatsHeader scenarios={detail.scenarios} />
      <RunNotices warnings={detail.warnings} missing={detail.missing} />
      <RunSummaryPanel detail={detail} />
    </div>
  )
}
