import { SearchCheck } from 'lucide-react'
import { useCallback } from 'react'
import { Navigate, useNavigate, useParams, useSearchParams } from 'react-router'
import { ViewFade } from '@/components/common/ViewFade'
import { EmptyState } from '@/components/common/EmptyState'
import { PageHeader } from '@/components/common/PageHeader'
import { FindingDeck } from '@/components/prreview/FindingDeck'
import { FindingGrid } from '@/components/prreview/FindingGrid'
import { FindingsRailSection } from '@/components/prreview/FindingsRailSection'
import { useFindingCommentCounts } from '@/components/prreview/finding-comments'
import { useCurrentPrReport } from '@/components/prreview/pr-review-context'
import { useProposal } from '@/components/prreview/useProposal'
import { pluralize } from '@/lib/format'
import { modeSearch } from '@/lib/mode'
import { evidenceRoute } from '@/lib/paths'
import { useSessionContext } from '@/lib/session-context'
import { useHotkeys } from '@/lib/useHotkeys'
import { rememberView, viewOf } from '@/lib/view-memory'
import type { PrFinding } from '@scout/shared'

const COLUMN = 'flex h-[calc(100dvh-var(--shell-h))] w-full min-w-0 flex-col gap-3 px-6 pt-6 pb-5'

/** Swipe mode: ←/→ move between findings; A / X approve or reject the suggested comment (toggles, like the card's buttons). */
function FindingHotkeys({ finding, go }: { finding: PrFinding; go: (delta: number) => void }) {
  const proposal = useProposal(finding)
  useHotkeys({ prev: () => go(-1), next: () => go(1), approve: () => proposal?.toggleApprove(), reject: () => proposal?.toggleReject() })
  return null
}

/**
 * `/s/:id/evidence/:findingId?` of a PR review: every finding of the report as a card (steps with their evidence,
 * Expected / Actual, the suggested comment and everything said on its lines). `?mode=` is swipe (one card at a time,
 * the default) or grid (every finding as a tile); the list is in the rail.
 */
export function PrEvidencePage() {
  const { sessionId } = useSessionContext()
  const { report } = useCurrentPrReport()
  const params = useParams()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const mode = viewOf(searchParams, 'findings', sessionId) === 'grid' ? 'grid' : 'swipe'
  const findings = report?.findings ?? []
  const commentCounts = useFindingCommentCounts(findings)
  const onSelect = useCallback((id: string) => navigate({ pathname: evidenceRoute(sessionId, id), search: searchParams.toString() }, { replace: true }), [navigate, sessionId, searchParams])
  const showView = useCallback((view: 'grid' | 'full', id = params['*'] ?? '') => {
    rememberView('findings', sessionId, view)
    navigate({ pathname: evidenceRoute(sessionId, id), search: modeSearch(searchParams, view === 'grid' ? 'grid' : 'swipe') }, { replace: true })
  }, [navigate, params, sessionId, searchParams])
  const openInDeck = useCallback((id: string) => showView('full', id), [showView])
  // G flips the grid, F leaves it (the bar's Grid | Full switch does the same).
  useHotkeys({ toggleGrid: () => showView(mode === 'grid' ? 'full' : 'grid'), toggleFile: () => showView('full') })

  const first = findings[0]
  if (!first) {
    return (
      <main className={COLUMN}>
        <PageHeader title="Findings" />
        <EmptyState
          icon={SearchCheck}
          title={report ? 'No findings' : 'No review report yet'}
          description={report ? 'The review skills found nothing to reproduce on this PR.' : 'Findings and their evidence show here once a review skill publishes its report.'}
        />
      </main>
    )
  }
  const urlId = params['*'] ?? ''
  const index = findings.findIndex((finding) => finding.id === urlId)
  const current = findings[index]
  // No finding in the path: the page draws the first one while the redirect puts it in the URL, so the frame (rail, header) never blinks out.
  const shown = current ?? first
  const redirect = current ? null : <Navigate to={{ pathname: evidenceRoute(sessionId, first.id), search: searchParams.toString() }} replace />

  const go = (delta: number) => {
    const next = findings[index + delta]
    if (next) onSelect(next.id)
  }
  const evidence = findings.reduce((sum, finding) => sum + finding.reproduction.evidence.length, 0)
  const said = [...commentCounts.values()].reduce((sum, count) => sum + count, 0)

  return (
    <main className={COLUMN}>
      {redirect}
      <FindingsRailSection findings={findings} commentCounts={commentCounts} currentId={shown.id} onSelect={onSelect} />
      <PageHeader title="Findings" summary={<>{pluralize(findings.length, 'finding')} · {pluralize(evidence, 'evidence item')} · {pluralize(said, 'comment')}</>} />
      <ViewFade view={mode} className="flex min-h-0 flex-1 flex-col gap-3">
        {redirect !== null ? null : mode === 'grid' ? (
          <FindingGrid findings={findings} currentId={shown.id} commentCounts={commentCounts} onOpen={openInDeck} />
        ) : (
          <>
            <FindingHotkeys finding={shown} go={go} />
            <FindingDeck findings={findings} currentId={shown.id} commentCounts={commentCounts} onNavigate={onSelect} />
          </>
        )}
      </ViewFade>
    </main>
  )
}
