import { useMemo } from 'react'
import { Navigate } from 'react-router'
import { PageHeader } from '@/components/common/PageHeader'
import { useCurrentPrReport } from '@/components/prreview/pr-review-context'
import { summaryCards } from '@/components/prsummary/summary-cards'
import { SummaryCards, SummaryGrid, SummaryRailSection } from '@/components/prsummary/SummaryViews'
import { hasPrSummary } from '@/components/layout/shell-config'
import { usePageMode } from '@/components/spec/usePageMode'
import { useCodeReviewDetail } from '@/lib/detail-kind'
import { sessionFilesRoute } from '@/lib/paths'
import { useSessionContext } from '@/lib/session-context'
import { useHotkeys } from '@/lib/useHotkeys'

/**
 * `/s/:id/summary` of a PR review (once it has a summary): the summary card (plain bullets, change tags, the PR's
 * facts), the PR description, the Jira tickets and other spec sources, and the changed files. Scroll or grid.
 */
export function PrSummaryPage() {
  const { sessionId } = useSessionContext()
  const detail = useCodeReviewDetail()
  const { report } = useCurrentPrReport()
  const { mode, openInScroll, showMode } = usePageMode()
  // G flips the grid, F leaves it (the bar's Grid | Full switch does the same).
  useHotkeys({ toggleGrid: () => showMode(mode === 'grid' ? 'scroll' : 'grid'), toggleFile: () => showMode('scroll') })
  const cards = useMemo(() => summaryCards(report, detail.spec), [report, detail.spec])

  // No summary yet: the tab is not there either, so this is never an empty page.
  if (!hasPrSummary(detail)) return <Navigate to={sessionFilesRoute(sessionId)} replace />

  return (
    <main className="mx-auto flex w-full max-w-[1100px] flex-col gap-5 px-6 py-6">
      <PageHeader title="Summary" summary={report ? <>{report.pr.repository} #{report.pr.number}</> : null} />
      <SummaryRailSection key={mode} cards={cards} />
      {mode === 'grid' ? (
        <SummaryGrid cards={cards} report={report} detail={detail} onOpen={openInScroll} />
      ) : (
        <SummaryCards cards={cards} report={report} detail={detail} sessionId={sessionId} />
      )}
    </main>
  )
}
