import type { Commit, Remote } from '@scout/shared'
import { GitMerge } from 'lucide-react'
import type { ReactNode } from 'react'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { formatFileCount, formatRelativeTime, formatStats } from '@/lib/format'
import { shortSha } from '@/lib/scope'
import { cn } from '@/lib/utils'
import { formatAbsoluteDate } from './commit-format'

/** The width of one node; every node has it, so the line segments meet at the centres. */
const NODE_WIDTH_CLASS = 'w-7'

/** A segment of the line: solid between pushed commits, dashed amber into a commit that is not on the remote. */
export type LineStyle = 'solid' | 'dashed'

/** Shared chrome of a timeline node: the line segments behind it and the node itself; every detail is in the tooltip. */
export interface NodeShellProps {
  selected: boolean
  /** The half segment from the previous node's centre to this one; null for the first node. */
  incoming: LineStyle | null
  /** The half segment from this node's centre to the next one; null for the last node. */
  outgoing: LineStyle | null
  label: string
  node: ReactNode
  tooltip: ReactNode
  'data-scope': string
  onSelect: () => void
  /** The whole strip is off (the diagram always shows the full change). */
  disabled?: boolean
}

function Segment({ style, side }: { style: LineStyle | null; side: 'left' | 'right' }) {
  if (style === null) return null
  return (
    <span
      aria-hidden
      data-segment={style}
      className={cn('absolute top-1/2 border-t-fine', side === 'left' ? 'right-1/2 left-0' : 'right-0 left-1/2', style === 'dashed' ? 'border-dashed border-st-m' : 'border-line')}
    />
  )
}

export function NodeShell({ selected, incoming, outgoing, label, node, tooltip, onSelect, disabled = false, ...rest }: NodeShellProps) {
  return (
    <li className={cn('relative flex h-8 shrink-0 items-center justify-center', NODE_WIDTH_CLASS)}>
      <Segment style={incoming} side="left" />
      <Segment style={outgoing} side="right" />
      <Tooltip>
        <TooltipTrigger
          render={
            <button
              type="button"
              aria-pressed={selected}
              aria-label={label}
              data-scope={rest['data-scope']}
              disabled={disabled}
              onClick={onSelect}
              className="relative z-10 flex size-7 cursor-pointer items-center justify-center rounded-md text-ink hover:bg-hover disabled:pointer-events-none"
            />
          }
        >
          {node}
        </TooltipTrigger>
        <TooltipContent side="top" className="flex-col items-start gap-0.5 text-left">
          {tooltip}
        </TooltipContent>
      </Tooltip>
    </li>
  )
}

/** Selected: ink fill, paper glyph, a paper gap then a fine ring (`0 0 0 2px paper-2, 0 0 0 3.5px line`). */
const SELECTED_NODE = 'border-selected-border bg-selected text-on-selected ring-[1.5px] ring-line ring-offset-2 ring-offset-paper-2'

/** A hollow 14px circle (dashed for the uncommitted changes), filled ink when selected. */
export function Dot({ selected, dashed = false }: { selected: boolean; dashed?: boolean }) {
  return (
    <span
      aria-hidden
      className={cn(
        'flex size-3.5 items-center justify-center rounded-full border-fine bg-surface transition-colors',
        dashed ? 'border-dashed border-ink-muted' : 'border-line',
        selected && SELECTED_NODE,
      )}
    />
  )
}

/** The 22px node with an icon inside: the full diff, and the merge commit (pink). */
export function Ring({ selected, merge = false, children }: { selected: boolean; merge?: boolean; children: ReactNode }) {
  return (
    <span
      aria-hidden
      className={cn(
        'flex size-[22px] items-center justify-center rounded-full border-fine bg-surface text-ink-muted transition-colors [&_svg]:size-3 [&_svg]:stroke-[2.5]',
        merge ? 'border-fill-line bg-pink text-hdr-ink' : 'border-line',
        selected && SELECTED_NODE,
      )}
    >
      {children}
    </span>
  )
}

interface CommitNodeProps {
  commit: Commit
  remote: Remote
  selected: boolean
  incoming: LineStyle | null
  outgoing: LineStyle | null
  onSelect: () => void
  disabled: boolean
}

export function CommitNode({ commit, remote, selected, incoming, outgoing, onSelect, disabled }: CommitNodeProps) {
  const sha = shortSha(commit.sha)
  return (
    <NodeShell
      selected={selected}
      incoming={incoming}
      outgoing={outgoing}
      label={`${commit.merge ? 'Merge commit' : 'Commit'} ${sha}: ${commit.subject}`}
      data-scope={commit.sha}
      onSelect={onSelect}
      disabled={disabled}
      node={
        commit.merge ? (
          <Ring selected={selected} merge>
            <GitMerge />
          </Ring>
        ) : (
          <Dot selected={selected} />
        )
      }
      tooltip={<CommitTooltip commit={commit} remote={remote} />}
    />
  )
}

function CommitTooltip({ commit, remote }: { commit: Commit; remote: Remote }) {
  return (
    <>
      <span className="font-bold">{commit.subject}</span>
      <span className="font-mono opacity-80">{shortSha(commit.sha)}</span>
      <span className="opacity-80">
        {commit.author} · {formatRelativeTime(commit.authoredAt)} · {formatAbsoluteDate(commit.authoredAt)}
      </span>
      <span className="opacity-80 tabular-nums">
        {formatFileCount(commit.stats.files)} {formatStats(commit.stats.additions, commit.stats.deletions)}
      </span>
      <span className="opacity-80">{commit.pushed && remote.ref !== null ? `On ${remote.ref}` : 'Not pushed yet'}</span>
      {commit.merge && (
        <span className="opacity-80">
          <span className="rounded-sm bg-paper/20 px-1 font-mono text-[10px] uppercase">merge</span>
          {' of '}
          <span className="font-mono">{commit.parents.map(shortSha).join(', ')}</span>
        </span>
      )}
    </>
  )
}
