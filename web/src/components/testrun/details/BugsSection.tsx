import type { Bug, Gap, TestRunDetail } from '@scout/shared'
import { useEffect, useRef } from 'react'
import { BugDetail, GapDetail } from '../BugDetail'
import { useRunDetails } from './run-details-context'

/** Where a bug's Jira key links to: the manifest's ticket, or the value itself when it already is a URL. */
function jiraUrlOf(bug: Bug, detail: TestRunDetail): string | undefined {
  if (bug.jira === undefined) return undefined
  if (/^https?:\/\//.test(bug.jira)) return bug.jira
  return detail.manifest.tickets.find((ticket) => ticket.key === bug.jira)?.url ?? undefined
}

/**
 * Every bug and known gap of the run, each with its own Agree and Comment. The URL's `item` (`bug:slug`, `gap:id`) is the one the section
 * scrolls to.
 */
export function BugsSection({ sessionId, detail, bugs, gaps }: { sessionId: string; detail: TestRunDetail; bugs: readonly Bug[]; gaps: readonly Gap[] }) {
  const item = useRunDetails()?.item ?? null
  const refs = useRef(new Map<string, HTMLDivElement>())
  useEffect(() => {
    if (item !== null) refs.current.get(item)?.scrollIntoView({ block: 'start' })
  }, [item])
  const holder = (key: string) => (element: HTMLDivElement | null) => {
    if (element) refs.current.set(key, element)
    else refs.current.delete(key)
  }
  return (
    <div className="flex flex-col gap-4">
      {bugs.map((bug) => (
        <div key={`bug:${bug.slug}`} ref={holder(`bug:${bug.slug}`)} data-item={`bug:${bug.slug}`} className="scroll-mt-2">
          <BugDetail sessionId={sessionId} bug={bug} scenarios={detail.scenarios} jiraUrl={jiraUrlOf(bug, detail)} />
        </div>
      ))}
      {gaps.map((gap) => (
        <div key={`gap:${gap.id}`} ref={holder(`gap:${gap.id}`)} data-item={`gap:${gap.id}`} className="scroll-mt-2">
          <GapDetail gap={gap} scenarios={detail.scenarios} />
        </div>
      ))}
    </div>
  )
}
