import type { EvidenceItem, TestRunSummary } from '@scout/shared'
import type { ReactNode } from 'react'
import { useCommentedOnlyFilter, useOpenCommentRefs } from '@/components/layout/commented-only'
import { CommentedOnlyToggle } from '@/components/layout/CommentedOnlyToggle'
import { RailSection } from '@/components/layout/RailSlot'
import { Badge } from '@/components/ui/badge'
import { cn } from '@/lib/utils'
import { evidenceCounts } from './evidence-counts'
import { EvidenceRunRow } from './EvidenceRunRow'
import { EvidenceThumb } from './EvidenceThumb'

export interface EvidenceRailProps {
  items: readonly EvidenceItem[]
  /** The items the media filter lets through (default: all of them); the list shows only these, numbered among themselves. */
  shown?: readonly EvidenceItem[]
  /** The test runs of the same work; they are the rail's second group. */
  runs?: readonly TestRunSummary[]
  sessionId: string
  /** The capture on show; empty while a run is. */
  currentPath: string
  /** The run on show. */
  currentRunId?: string | null
  onSelect: (path: string) => void
  onSelectRun?: (id: string) => void
}

function Heading({ title, count, children }: { title: string; count: number | string; children?: ReactNode }) {
  return (
    <div className="flex h-7 items-center gap-2 pl-1">
      <h2 className="m-0 text-[15px] font-bold">{title}</h2>
      <Badge>{count}</Badge>
      {children}
    </div>
  )
}

/**
 * The Evidence page's block in the session rail: "Captures" (the session's own evidence items, only when there are any) and "Test runs" (one row
 * per run of the same work). With no runs the one group keeps the plain "Evidence" title. While a run is open the block shrinks to leave the rail to that run's scenario list.
 */
export function EvidenceRail({ items, shown = items, runs = [], sessionId, currentPath, currentRunId = null, onSelect, onSelectRun }: EvidenceRailProps) {
  const { images, videos } = evidenceCounts(items)
  const openRefs = useOpenCommentRefs('evidence')
  const commented = useCommentedOnlyFilter(shown, (item) => openRefs.has(item.path))
  const summary = [images > 0 ? `${images} ${images === 1 ? 'image' : 'images'}` : null, videos > 0 ? `${videos} ${videos === 1 ? 'video' : 'videos'}` : null].filter(Boolean).join(' · ')
  const withRuns = runs.length > 0
  return (
    <RailSection>
      <div data-slot="evidence-rail" className={cn('flex min-h-0 flex-col gap-4 overflow-y-auto px-2.5 pt-3.5 pb-2', currentRunId !== null ? 'max-h-[45%] flex-none border-b-fine border-line' : 'flex-1')}>
        {items.length > 0 && (
          <section aria-label={withRuns ? 'Captures' : 'Evidence'} className="flex flex-col gap-2">
            <Heading title={withRuns ? 'Captures' : 'Evidence'} count={commented.items.length < items.length ? `${commented.items.length} of ${items.length}` : items.length}>
              <span className="ml-auto truncate text-xs font-medium text-ink-muted">{summary}</span>
              <CommentedOnlyToggle size="sm" count={commented.count} active={commented.active} onToggle={commented.toggle} className="self-center" />
            </Heading>
            <ul aria-label="Evidence items" className="m-0 flex list-none flex-col gap-1.5 p-0 pr-0.5">
              {commented.items.map((item) => (
                <EvidenceThumb key={item.path} item={item} position={shown.indexOf(item) + 1} sessionId={sessionId} current={item.path === currentPath} onSelect={onSelect} />
              ))}
            </ul>
          </section>
        )}
        {withRuns && (
          <section aria-label="Test runs" className="flex flex-col gap-2">
            <Heading title="Test runs" count={runs.length} />
            <ul aria-label="Linked test runs" className="m-0 flex list-none flex-col gap-1.5 p-0 pr-0.5">
              {runs.map((run) => (
                <EvidenceRunRow key={run.id} run={run} current={run.id === currentRunId} onSelect={(id) => onSelectRun?.(id)} />
              ))}
            </ul>
          </section>
        )}
      </div>
    </RailSection>
  )
}
