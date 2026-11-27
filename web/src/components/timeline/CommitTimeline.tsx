import { UNCOMMITTED_SCOPE, type ChangeStats, type CommitList, type Remote, type Scope } from '@scout/shared'
import { Layers } from 'lucide-react'
import { useEffect, useRef } from 'react'
import { Button } from '@/components/ui/button'
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip'
import { formatFileCount, formatStats } from '@/lib/format'
import { shortSha, timelineItems, type TimelineItem } from '@/lib/scope'
import { cn } from '@/lib/utils'
import { truncateSubject } from './commit-format'
import { CommitNode, Dot, NodeShell, Ring, type LineStyle } from './CommitNode'

/** What the selected scope's own tree load looks like, for the strip's busy and error states. */
export interface ScopeLoadState {
  loading: boolean
  error: Error | null
  reload: () => void
}

export interface CommitTimelineProps {
  /** The session's commit list; null until it has loaded (or when it failed). */
  list: CommitList | null
  loading: boolean
  error: Error | null
  /** The full diff's totals, shown beside the strip when the full diff is the scope. */
  totals: ChangeStats
  /** The scope in the URL (null: the full diff). */
  selected: Scope | null
  onSelect: (scope: Scope | null) => void
  /** The selected scope's tree load (undefined for the full diff). */
  scopeLoad?: ScopeLoadState
  /** Leave the merge commits out of the strip (the selected one stays). */
  hideMerges?: boolean
  /** Why the strip is off, when it is (the Diagram view always shows the full change): its nodes are disabled and this is the tooltip. */
  disabledReason?: string
}

const NO_REMOTE: Remote = { ref: null, ahead: 0, behind: 0 }

/** The line segment leading into `item`: dashed when it is not on the remote. */
function lineInto(item: TimelineItem | undefined): LineStyle | null {
  if (item === undefined || item.kind === 'full') return null
  return item.kind === 'commit' && item.commit.pushed ? 'solid' : 'dashed'
}

/** The scope in words, beside the strip: "Full diff 6 files +272 −51", "abc1234 subject", "Uncommitted 2 files". */
function ScopeName({ item, totals }: { item: TimelineItem | undefined; totals: ChangeStats }) {
  if (item === undefined || item.kind === 'full') {
    return (
      <>
        <strong>Full diff</strong> <span className="text-ink-muted tabular-nums">{formatFileCount(totals.files)} {formatStats(totals.additions, totals.deletions)}</span>
      </>
    )
  }
  if (item.kind === 'uncommitted') {
    return (
      <>
        <strong>Uncommitted</strong> <span className="text-ink-muted tabular-nums">{formatFileCount(item.stats.files)}</span>
      </>
    )
  }
  return (
    <>
      <strong className="font-mono">{shortSha(item.commit.sha)}</strong> <span className="text-ink-muted">{truncateSubject(item.commit.subject)}</span>
    </>
  )
}

/**
 * The commits since the base as one slim line for the page's bottom bar: the "Full diff" node first, one
 * node per commit (oldest left, newest right) and the uncommitted changes at the end, with the current scope named in text beside it. A node's
 * details are its tooltip. Each commit carries its pushed state; the line is dashed where the remote does not have it yet. Selecting a
 * node narrows the page to that scope (`?commit=`).
 */
export function CommitTimeline({ list, loading, error, totals, selected, onSelect, scopeLoad, hideMerges = false, disabledReason }: CommitTimelineProps) {
  const stripRef = useRef<HTMLUListElement>(null)
  const items = timelineItems(list, { hideMerges, selected })
  const itemCount = items.length
  const remote = list?.remote ?? NO_REMOTE
  const disabled = disabledReason !== undefined

  // Keep the selected node centred in the strip.
  useEffect(() => {
    const strip = stripRef.current
    const node = strip?.querySelector<HTMLElement>('[aria-pressed="true"]')?.parentElement
    if (!strip || !node) return
    strip.scrollLeft = Math.max(0, node.offsetLeft - (strip.clientWidth - node.offsetWidth) / 2)
  }, [selected, itemCount])

  const busy = (list === null && loading) || scopeLoad?.loading === true
  const current = items.find((item) => item.scope === selected)

  const strip = (
    <section
      aria-label="Commits"
      aria-disabled={disabled || undefined}
      tabIndex={disabled ? 0 : undefined}
      className={cn('flex min-w-0 items-center gap-3', disabled && 'opacity-50')}
    >
      <ul
        ref={stripRef}
        aria-busy={busy || undefined}
        className="relative m-0 flex min-w-0 list-none items-center overflow-x-auto overflow-y-hidden p-0 [scrollbar-width:none]"
        data-testid="commit-strip"
      >
        {items.map((item, index) => {
          const incoming = lineInto(item)
          const outgoing = lineInto(items[index + 1])
          if (item.kind === 'commit') {
            return (
              <CommitNode
                key={item.scope}
                commit={item.commit}
                remote={remote}
                selected={selected === item.scope}
                incoming={incoming}
                outgoing={outgoing}
                disabled={disabled}
                onSelect={() => onSelect(item.scope)}
              />
            )
          }
          if (item.kind === 'uncommitted') {
            const active = selected === UNCOMMITTED_SCOPE
            return (
              <NodeShell
                key={item.scope}
                selected={active}
                incoming={incoming}
                outgoing={outgoing}
                disabled={disabled}
                label={`Uncommitted changes: ${formatFileCount(item.stats.files)}`}
                data-scope={UNCOMMITTED_SCOPE}
                onSelect={() => onSelect(UNCOMMITTED_SCOPE)}
                node={<Dot selected={active} dashed />}
                tooltip={
                  <>
                    <span className="font-bold">Uncommitted changes</span>
                    <span className="opacity-80 tabular-nums">
                      {formatFileCount(item.stats.files)} {formatStats(item.stats.additions, item.stats.deletions)}
                    </span>
                    <span className="opacity-80">Index and working tree vs HEAD</span>
                  </>
                }
              />
            )
          }
          const active = selected === null
          const stats = `${formatFileCount(totals.files)} ${formatStats(totals.additions, totals.deletions)}`
          return (
            <NodeShell
              key="full"
              selected={active}
              incoming={null}
              outgoing={outgoing}
              disabled={disabled}
              label={`Full diff: ${stats}`}
              data-scope="full"
              onSelect={() => onSelect(null)}
              node={
                <Ring selected={active}>
                  <Layers />
                </Ring>
              }
              tooltip={
                <>
                  <span className="font-bold">Full diff</span>
                  <span className="opacity-80 tabular-nums">{stats}</span>
                  <span className="opacity-80">Working tree vs base</span>
                </>
              }
            />
          )
        })}
        {error && (
          <li role="status" className="flex h-8 items-center px-2 text-xs font-semibold text-ink-muted">
            Couldn't load the commits: {error.message}
          </li>
        )}
      </ul>
      <p data-testid="scope-name" className="m-0 min-w-0 truncate text-[12.5px]">
        <ScopeName item={current} totals={totals} />
      </p>
      {scopeLoad?.error && (
        <span role="status" className="flex shrink-0 items-center gap-1 text-xs font-semibold text-red">
          <span title={scopeLoad.error.message}>Couldn't load this scope</span>
          <Button variant="ghost" size="sm" onClick={scopeLoad.reload}>
            Retry
          </Button>
        </span>
      )}
    </section>
  )

  return (
    <TooltipProvider delay={150}>
      {disabled ? (
        <Tooltip>
          <TooltipTrigger render={<div className="min-w-0" />}>{strip}</TooltipTrigger>
          <TooltipContent side="top">{disabledReason}</TooltipContent>
        </Tooltip>
      ) : (
        strip
      )}
    </TooltipProvider>
  )
}
