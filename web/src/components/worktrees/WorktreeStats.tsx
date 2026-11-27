import type { WorktreeSummary } from '@scout/shared'
import { GitPullRequest } from 'lucide-react'
import { Fragment, type ReactNode } from 'react'
import { Tag } from '@/components/ui/tag'
import { formatAdditions, formatDeletions, pluralize } from '@/lib/format'

function Sep() {
  return <span aria-hidden className="mx-1 text-ink-muted">|</span>
}

/** The change numbers of a worktree: files and lines, ahead/behind, uncommitted entries and the PR. Zero parts (no changes, level with the base) are left out; parts are separated, with a leading separator only when `leadingSeparator` (after the branch pair). */
export function WorktreeStats({ worktree, leadingSeparator = true }: { worktree: WorktreeSummary; leadingSeparator?: boolean }) {
  const { stats, ahead, behind, uncommitted, pr } = worktree
  const parts: ReactNode[] = []
  if (stats.files > 0 || stats.additions > 0 || stats.deletions > 0) {
    parts.push(
      <span key="files" aria-label="File changes" className="inline-flex shrink-0 items-center gap-2 font-sans text-xs font-medium text-ink">
        <span>{pluralize(stats.files, 'file')}</span>
        <span className="font-mono text-green">{formatAdditions(stats.additions)}</span>
        <span className="font-mono text-red">{formatDeletions(stats.deletions)}</span>
      </span>,
    )
  }
  // Only the non-zero side: "2 ahead", "1 behind" or both; nothing when level with the base.
  const drift = [
    ...(ahead !== null && ahead > 0 ? [`${ahead} ahead`] : []),
    ...(behind !== null && behind > 0 ? [`${behind} behind`] : []),
  ]
  if (ahead !== null && behind !== null && drift.length > 0) {
    parts.push(
      <span key="drift" aria-label={drift.join(', ')} title={`${pluralize(ahead, 'commit')} on this branch that the base doesn't have; ${pluralize(behind, 'commit')} on the base that this branch doesn't have yet`} className="shrink-0 font-sans text-xs font-medium text-ink">
        {drift.join(' · ')}
      </span>,
    )
  }
  if (uncommitted > 0) parts.push(<Tag key="uncommitted" tone="warn" size="sm" className="shrink-0">{uncommitted} uncommitted</Tag>)
  if (pr) {
    parts.push(
      <a
        key="pr"
        href={pr.url}
        target="_blank"
        rel="noreferrer"
        aria-label={`PR #${pr.number} · ${pr.state}`}
        title={`PR #${pr.number} · ${pr.state}`}
        onClick={(event) => event.stopPropagation()}
        className="inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-md px-1 py-0.5 text-info-bd underline-offset-4 hover:bg-hover hover:underline focus-visible:bg-hover focus-visible:underline"
      >
        <GitPullRequest aria-hidden className="size-3.5" />
        <span>#{pr.number}</span>
      </a>,
    )
  }
  return (
    <>
      {parts.map((part, index) => (
        <Fragment key={index}>
          {(index > 0 || leadingSeparator) && <Sep />}
          {part}
        </Fragment>
      ))}
    </>
  )
}
