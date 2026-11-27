import { ExternalLink, PanelRight, Send } from 'lucide-react'
import { useMemo } from 'react'
import { Link, useSearchParams } from 'react-router'
import { EmptyState } from '@/components/common/EmptyState'
import { PageToolbar } from '@/components/common/PageToolbar'
import { SessionLiveUpdates } from '@/components/layout/SessionLiveUpdates'
import { ShellConfigProvider } from '@/components/layout/ShellConfigProvider'
import { RUN_SEND_PARAM, useSendSheet } from '@/components/send/send-context'
import { SendProvider } from '@/components/send/SendProvider'
import { SendSheet } from '@/components/send/SendSheet'
import { useRunDetails } from '@/components/testrun/details/run-details-context'
import { RunDetailsProvider } from '@/components/testrun/details/RunDetailsProvider'
import { RunDetailsSheet } from '@/components/testrun/details/RunDetailsSheet'
import { Button, buttonVariants } from '@/components/ui/button'
import { isTestRunDetail } from '@/lib/detail-kind'
import { useSessionDetail } from '@/lib/hooks'
import { sessionRoute } from '@/lib/paths'
import { embeddedRunPlace, RunPlaceContext, SCENARIO_PARAM } from '@/lib/run-place'
import { SessionContext, type SessionContextValue } from '@/lib/session-context'
import { ReviewPage } from '@/pages/testrun/ReviewPage'
import { NO_PR_COMMENTS, PrCommentsContext } from '@/state/pr-comments-context'
import { ReviewProvider } from '@/state/ReviewProvider'

/** The action words give way to their icons while the toolbar is narrow, so the row stays one line (51px) like the other tabs' toolbars; the names stay for assistive technology and the tooltip. */
const LABEL = '@max-[1280px]:sr-only'

/** The run's own actions at the right of the Review toolbar: Run details, Send test review (its own sheet, on the run's review), and the way to the run's page. */
function EmbeddedRunActions({ runId }: { runId: string }) {
  const details = useRunDetails()
  const sheet = useSendSheet()
  return (
    <>
      <Button size="sm" title="Run details" aria-expanded={details?.section != null} onClick={() => (details?.section != null ? details.close() : details?.open('summary'))}>
        <PanelRight aria-hidden />
        <span className={LABEL}>Run details</span>
      </Button>
      <Button size="sm" title="Send test review" aria-expanded={sheet?.open === true} onClick={() => sheet?.setOpen(!sheet.open)}>
        <Send aria-hidden />
        <span className={LABEL}>Send test review</span>
      </Button>
      <Link to={sessionRoute('test-run', runId)} title="Open the run on its own page" className={buttonVariants({ size: 'sm' })}>
        <ExternalLink aria-hidden />
        <span className={LABEL}>Open run</span>
      </Link>
    </>
  )
}

/**
 * A test run's Review surface inside a development session's Evidence tab (`?run=<id>[&scenario=<id>]`): the run's own providers (session, review, Send,
 * Run details) around the same `ReviewPage` the run's page uses, so a verdict or a comment is saved to the run's review exactly as there. The
 * session's own bar, tabs and Send stay as they are; the run's Send sheet and Run details open from the toolbar.
 */
export function EmbeddedRun({ workspaceId, runId }: { workspaceId: string; runId: string }) {
  const { detail, error, reload } = useSessionDetail(runId)
  const [searchParams] = useSearchParams()
  const scenarioId = searchParams.get(SCENARIO_PARAM) ?? ''
  const value = useMemo<SessionContextValue | null>(() => (detail ? { sessionId: runId, detail, reload } : null), [runId, detail, reload])
  const place = useMemo(() => embeddedRunPlace(workspaceId, runId, scenarioId), [workspaceId, runId, scenarioId])

  if (error || (detail && !isTestRunDetail(detail))) {
    return (
      <div className="min-h-0 flex-1 px-6 py-8">
        <EmptyState icon={Send} title="Can't open this test run" description={error?.message ?? 'The session is not a test run.'} />
      </div>
    )
  }
  if (!value) {
    return (
      // The page's own frame (main and an empty toolbar row) while the run loads, so the bar and row do not vanish for a few frames between a capture and the run.
      <main aria-busy="true" className="flex h-[calc(100dvh-var(--shell-h))] min-w-0 flex-col">
        <PageToolbar aria-label="Scenarios">
          {/* The shape of the view switch, quiet, so the row has its first control from the first frame. */}
          <span aria-hidden className="h-8 w-[74px] rounded-lg bg-sunken @min-[880px]:w-[132px]" />
        </PageToolbar>
        <div className="flex-1 px-6 py-24 text-center text-sm font-semibold text-ink-muted">Loading test run…</div>
      </main>
    )
  }
  return (
    <SessionContext.Provider value={value}>
      <ShellConfigProvider kind="test-run">
        <ReviewProvider>
          {/* The workspace's GitHub PR threads are not the run's: its Send sheet counts only its own comments. */}
          <PrCommentsContext.Provider value={NO_PR_COMMENTS}>
            <RunPlaceContext.Provider value={place}>
              <SendProvider param={RUN_SEND_PARAM}>
                <RunDetailsProvider>
                  <SessionLiveUpdates />
                  <ReviewPage toolbarEnd={<EmbeddedRunActions runId={runId} />} />
                  <SendSheet />
                  <RunDetailsSheet />
                </RunDetailsProvider>
              </SendProvider>
            </RunPlaceContext.Provider>
          </PrCommentsContext.Provider>
        </ReviewProvider>
      </ShellConfigProvider>
    </SessionContext.Provider>
  )
}
