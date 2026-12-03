import type { EvidenceItem } from '@scout/shared'
import { Images, MessageSquare } from 'lucide-react'
import { useMemo, useReducer } from 'react'
import { Navigate, useNavigate, useParams, useSearchParams } from 'react-router'
import { ViewFade } from '@/components/common/ViewFade'
import { EmptyState } from '@/components/common/EmptyState'
import { PageToolbar } from '@/components/common/PageToolbar'
import { PageHeader } from '@/components/common/PageHeader'
import { EmbeddedRun } from '@/components/evidence/EmbeddedRun'
import { EvidenceFull } from '@/components/evidence/EvidenceFull'
import { EvidenceGrid } from '@/components/evidence/EvidenceGrid'
import { EvidenceMediaSwitch } from '@/components/evidence/EvidenceMediaSwitch'
import { evidenceCounts } from '@/components/evidence/evidence-counts'
import { matchesMedia, mediaOf, mediaParams, type EvidenceMedia } from '@/components/evidence/evidence-media'
import { EvidenceNav } from '@/components/evidence/EvidenceNav'
import { EvidenceRail } from '@/components/evidence/EvidenceRail'
import { SpecViewSwitch } from '@/components/spec/SpecViewSwitch'
import { Button } from '@/components/ui/button'
import { Kbd } from '@/components/ui/kbd'
import { evidenceRoute, evidenceRunRoute } from '@/lib/paths'
import { RUN_PARAM } from '@/lib/run-place'
import { useLinkedRuns } from '@/state/linked-runs-context'
import { isTestRunDetail, useCodeReviewDetail } from '@/lib/detail-kind'
import { searchString } from '@/lib/scope'
import { useSessionContext } from '@/lib/session-context'
import { specViewParams, type SpecView } from '@/lib/spec-view'
import { rememberView, viewOf } from '@/lib/view-memory'
import { useHotkeys } from '@/lib/useHotkeys'
import { PrEvidencePage } from './PrEvidencePage'

/** The page column: the viewport minus the bar, so the card (and its viewer) fit without page scroll. */
const COLUMN = 'mx-auto flex h-[calc(100dvh-var(--shell-h))] w-full max-w-[1400px] flex-col gap-4 overflow-y-auto px-6 py-4'

/** `/s/:id/evidence/*`: a PR review's findings (`PrEvidencePage`), else the session's evidence folder. */
export function EvidencePage() {
  const { detail } = useSessionContext()
  return !isTestRunDetail(detail) && detail.manifest.kind === 'pr-review' ? <PrEvidencePage /> : <CodeReviewEvidencePage />
}

/**
 * `/s/:id/evidence`: the session's captures and the test runs of the same work, both in the rail. `?run=<id>` shows that run's Review surface here
 * (`EmbeddedRun`); otherwise the URL names the current capture and `?mode=grid` the contact sheet. With no captures the newest run opens first.
 */
function CodeReviewEvidencePage() {
  const { sessionId } = useSessionContext()
  const detail = useCodeReviewDetail()
  const { runs } = useLinkedRuns()
  const [searchParams] = useSearchParams()
  const items = useMemo(() => [...detail.evidence].sort((a, b) => a.order - b.order), [detail.evidence])
  const runId = searchParams.get(RUN_PARAM)

  if (runId !== null) return <EmbeddedRunPage items={items} runs={runs ?? []} runId={runId} />
  const newest = runs?.[0]
  if (items.length === 0 && newest) return <Navigate to={evidenceRunRoute(sessionId, newest.id)} replace />
  if (items.length === 0 && runs === null) {
    return <main className="flex-1 px-6 py-24 text-center text-sm font-semibold text-ink-muted" aria-busy="true">Loading evidence…</main>
  }
  return <CapturesPage items={items} runs={runs ?? []} />
}

type RunsOf = ReturnType<typeof useLinkedRuns>['runs']

/** A run in the rail, a capture clicked, and what to do about it: every selection leaves the other's parameters behind. */
function useRailSelection(sessionId: string) {
  const navigate = useNavigate()
  return {
    toCapture: (path: string) => navigate({ pathname: evidenceRoute(sessionId, path) }),
    toRun: (id: string) => navigate(evidenceRunRoute(sessionId, id)),
  }
}

/** The Evidence tab on a test run: the rail lists captures and runs, the run's own Review fills the page and its scenario list joins the rail. */
function EmbeddedRunPage({ items, runs, runId }: { items: readonly EvidenceItem[]; runs: NonNullable<RunsOf>; runId: string }) {
  const { sessionId } = useSessionContext()
  const { toCapture, toRun } = useRailSelection(sessionId)
  return (
    <>
      <EvidenceRail items={items} runs={runs} sessionId={sessionId} currentPath="" currentRunId={runId} onSelect={toCapture} onSelectRun={toRun} />
      <EmbeddedRun key={runId} workspaceId={sessionId} runId={runId} />
    </>
  )
}

/** `/s/:id/evidence/*path?`: the URL names the current capture (default: the first), `?mode=grid` the contact sheet. The list is in the rail. */
function CapturesPage({ items, runs }: { items: readonly EvidenceItem[]; runs: NonNullable<RunsOf> }) {
  const { sessionId } = useSessionContext()
  const params = useParams()
  const navigate = useNavigate()
  const { toRun } = useRailSelection(sessionId)
  const [searchParams] = useSearchParams()
  const [commentToken, bumpComment] = useReducer((count: number) => count + 1, 0)
  const view = viewOf(searchParams, 'evidence', sessionId)
  const urlPath = params['*'] ?? ''
  const { images, videos } = evidenceCounts(items)
  // The filter only shows when there is something to choose between; a stale `?media=` with one kind left falls back to all.
  const mixed = images > 0 && videos > 0
  const media = mixed ? mediaOf(searchParams) : 'all'
  const visible = media === 'all' ? items : items.filter((item) => matchesMedia(item, media))
  const current = visible.find((item) => item.path === urlPath)
  const index = Math.max(0, visible.findIndex((item) => item.path === current?.path))

  function show(next: SpecView, path = current?.path ?? '') {
    rememberView('evidence', sessionId, next)
    navigate({ pathname: evidenceRoute(sessionId, path), search: searchString(specViewParams(searchParams, next)) }, { replace: true })
  }
  const open = (path: string) => show('full', path)
  const step = (delta: number) => {
    const next = visible[index + delta]
    if (next) show('full', next.path)
  }
  /** Keep the item on show when it passes the new filter, else go to the first that does. */
  function filter(next: EvidenceMedia) {
    const keep = current && matchesMedia(current, next) ? current : items.find((item) => matchesMedia(item, next))
    navigate({ pathname: evidenceRoute(sessionId, keep?.path ?? ''), search: searchString(mediaParams(searchParams, next)) }, { replace: true })
  }

  useHotkeys({
    toggleGrid: () => show(view === 'grid' ? 'full' : 'grid'),
    toggleFile: () => show('full'),
    ...(view === 'full' ? { prev: () => step(-1), next: () => step(1), comment: bumpComment } : {}),
  })

  const first = visible[0]
  if (!first) {
    return (
      <main className={COLUMN}>
        <PageHeader title="Evidence" />
        <EmptyState
          icon={Images}
          title="No evidence"
          description={
            <>
              Nothing in the session's <code className="font-mono">evidence/</code> folder. Screenshots and recordings the agent captures would show here.
            </>
          }
        />
      </main>
    )
  }
  // No capture in the path: the page draws the first one while the redirect puts it in the URL, so the frame (rail, toolbar) never blinks out.
  const shown = current ?? first
  const redirect = current ? null : <Navigate to={{ pathname: evidenceRoute(sessionId, first.path), search: searchParams.toString() }} replace />

  return (
    <main className="flex h-[calc(100dvh-var(--shell-h))] min-w-0 flex-col" data-view={view}>
      {redirect}
      <EvidenceRail items={items} shown={visible} runs={runs} sessionId={sessionId} currentPath={view === 'full' ? shown.path : ''} onSelect={open} onSelectRun={toRun} />
      <PageToolbar aria-label="Evidence" data-slot="evidence-toolbar">
        <SpecViewSwitch view={view} onChange={(next) => show(next)} label="Evidence view" />
        {mixed && <EvidenceMediaSwitch media={media} counts={{ all: items.length, images, videos }} onChange={filter} />}
        {view === 'full' && (
          <>
            <EvidenceNav index={index} total={visible.length} onGo={step} />
            <Button size="sm" className="ml-auto" title="Comment" shortcut="C" onClick={bumpComment}>
              <MessageSquare aria-hidden />
              Comment
              <Kbd>C</Kbd>
            </Button>
          </>
        )}
      </PageToolbar>
      {redirect !== null ? <div className="min-h-0 flex-1" /> : view === 'grid' ? (
        <ViewFade view="grid" className="scroll-stable min-h-0 flex-1 overflow-y-auto">
          <div className="mx-auto w-full max-w-[1400px] px-4 py-4 md:px-6">
            <EvidenceGrid items={visible} sessionId={sessionId} onOpen={open} />
          </div>
        </ViewFade>
      ) : (
        <ViewFade view={`full:${shown.path}`} className="min-h-0 flex-1">
          <EvidenceFull key={shown.path} item={shown} sessionId={sessionId} commentToken={commentToken} />
        </ViewFade>
      )}
    </main>
  )
}
