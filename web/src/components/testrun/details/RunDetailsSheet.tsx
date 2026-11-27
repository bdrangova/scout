import type { TestRunDetail } from '@scout/shared'
import { Maximize2, Minimize2, X } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Button } from '@/components/ui/button'
import { useExitDelay } from '@/hooks/useExitDelay'
import { SHEET_EXIT_MS } from '@/lib/motion'
import { Segmented, SegmentedItem } from '@/components/ui/segmented'
import { useTestRunDetail } from '@/lib/detail-kind'
import { DETAILS_LABELS, DETAILS_SECTIONS, type DetailsSection } from '@/lib/run-details'
import { useSessionContext } from '@/lib/session-context'
import { cn } from '@/lib/utils'
import { BugsSection } from './BugsSection'
import { DataSection } from './DataSection'
import { DocumentsSection } from './DocumentsSection'
import { EnvironmentSection } from './EnvironmentSection'
import { LogsSection } from './LogsSection'
import { PlanSection } from './PlanSection'
import { useRunDetails } from './run-details-context'
import { splitOverview } from './run-overview'
import { SummarySection } from './SummarySection'

export const RUN_DETAILS_SHEET_ID = 'run-details-sheet'

/** The sections the run has something for, in the sheet's order, with the number each shows next to its name. */
function sectionsOf(detail: TestRunDetail): { id: DetailsSection; count?: number }[] {
  const { index } = detail
  const overview = splitOverview(index)
  const setup = index.dataSetup
  const hasSetup =
    setup !== undefined && (setup.steps.length > 0 || setup.videos.length > 0 || setup.screenshots.length > 0 || setup.snapshotPath !== undefined || setup.notes !== undefined)
  const logs = index.logs?.length ?? 0
  const bugs = (index.bugs?.length ?? 0) + (index.gaps?.length ?? 0)
  const present: Record<DetailsSection, { show: boolean; count?: number }> = {
    summary: { show: true },
    plan: { show: overview.plans.length > 0 },
    environment: { show: overview.environment !== null },
    data: { show: hasSetup },
    logs: { show: logs > 0, count: logs },
    bugs: { show: bugs > 0, count: bugs },
    documents: { show: overview.others.length > 0, count: overview.others.length },
  }
  return DETAILS_SECTIONS.flatMap((id) => (present[id].show ? [{ id, count: present[id].count }] : []))
}

function SectionBody({ section, detail, sessionId }: { section: DetailsSection; detail: TestRunDetail; sessionId: string }) {
  const { index } = detail
  const overview = useMemo(() => splitOverview(index), [index])
  switch (section) {
    case 'summary':
      return <SummarySection detail={detail} />
    case 'plan':
      return <PlanSection sessionId={sessionId} plans={overview.plans} />
    case 'environment':
      return overview.environment === null ? null : <EnvironmentSection items={overview.environment} />
    case 'data':
      return index.dataSetup === undefined ? null : <DataSection sessionId={sessionId} setup={index.dataSetup} />
    case 'logs':
      return <LogsSection logs={index.logs ?? []} />
    case 'bugs':
      return <BugsSection sessionId={sessionId} detail={detail} bugs={index.bugs ?? []} gaps={index.gaps ?? []} />
    case 'documents':
      return <DocumentsSection panels={overview.others} />
  }
}

/**
 * Run details: a right-side sheet under the bar (about 640px, or the full width with the toggle) that holds what a test run's other pages held
 * (summary, plan, environment, data setup, logs, bugs and gaps, the index's other panels), one section at a time; the section is the URL's
 * `?details=`. Not modal: the review behind stays visible. Esc or the cross closes it.
 */
export function RunDetailsSheet() {
  const details = useRunDetails()
  const { sessionId } = useSessionContext()
  const detail = useTestRunDetail()
  const [wide, setWide] = useState(false)
  const ref = useRef<HTMLElement>(null)
  const open = details?.section != null
  const close = details?.close
  const sections = useMemo(() => sectionsOf(detail), [detail])
  // Closing keeps the sheet on screen, inert, while it slides away; it shows the section it had.
  const present = useExitDelay(open, SHEET_EXIT_MS)
  const closing = present && !open
  const [lastSection, setLastSection] = useState(details?.section ?? null)
  if (details?.section != null && details.section !== lastSection) setLastSection(details.section)
  const shown = details?.section ?? lastSection

  useEffect(() => {
    if (!open) return
    const before = document.activeElement
    ref.current?.focus({ preventScroll: true })
    return () => {
      if (before instanceof HTMLElement && before.isConnected) before.focus({ preventScroll: true })
    }
  }, [open])

  useEffect(() => {
    if (!open || !close) return
    function onKeyDown(event: KeyboardEvent) {
      if (event.key !== 'Escape' || event.defaultPrevented) return
      close?.()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [open, close])

  if (!details || !present || shown === null) return null
  // A section the run lacks (a stale link) shows the Summary.
  const active = sections.some((section) => section.id === shown) ? shown : 'summary'
  return (
    <section
      ref={ref}
      id={RUN_DETAILS_SHEET_ID}
      role="dialog"
      aria-modal="false"
      aria-label="Run details"
      tabIndex={-1}
      data-wide={wide || undefined}
      inert={closing}
      aria-hidden={closing || undefined}
      className={cn(closing ? 'sheet-out-right' : 'sheet-in-right', 'fixed top-(--shell-h) right-0 bottom-0 z-30 flex w-[640px] max-w-full flex-col border-l-fine border-line bg-paper shadow-panel outline-none max-lg:w-full', wide && 'w-full')}
    >
      <header className="flex shrink-0 flex-col gap-2 border-b-fine border-line bg-paper-2 px-4 py-2.5">
        <div className="flex h-8 items-center gap-2">
          <h2 className="m-0 text-[15px] font-bold">Run details</h2>
          <Button
            size="icon-sm"
            variant="ghost"
            className="ml-auto max-lg:hidden"
            aria-label={wide ? 'Back to side panel' : 'Open full width'}
            aria-pressed={wide}
            onClick={() => setWide((value) => !value)}
          >
            {wide ? <Minimize2 aria-hidden /> : <Maximize2 aria-hidden />}
          </Button>
          <Button size="icon-sm" variant="ghost" className="lg:ml-0 max-lg:ml-auto" aria-label="Close" shortcut="Esc" onClick={details.close}>
            <X aria-hidden />
          </Button>
        </div>
        <Segmented aria-label="Run details sections" variant="pills">
          {sections.map((section) => (
            <SegmentedItem key={section.id} pressed={section.id === active} count={section.count} onClick={() => details.open(section.id)}>
              {DETAILS_LABELS[section.id]}
            </SegmentedItem>
          ))}
        </Segmented>
      </header>
      <div key={active} data-section={active} className="min-h-0 flex-1 overflow-y-auto p-4">
        <SectionBody section={active} detail={detail} sessionId={sessionId} />
      </div>
    </section>
  )
}
