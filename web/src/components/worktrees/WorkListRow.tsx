import { GitBranch, GitPullRequest, House, PackageX, Play } from 'lucide-react'
import { useState, type KeyboardEvent, type MouseEvent } from 'react'
import { Link, useNavigate } from 'react-router'
import { TicketStrip } from '@/components/session/TicketStrip'
import { Button } from '@/components/ui/button'
import { Hint } from '@/components/ui/hint'
import { Tag, tagVariants } from '@/components/ui/tag'
import { formatAdditions, formatDeletions, pluralize } from '@/lib/format'
import { worktreeRoute } from '@/lib/paths'
import type { WorkRow } from '@/lib/work'
import { cn } from '@/lib/utils'
import { DisposeDialog } from './DisposeDialog'
import { StartMenu } from './StartMenu'
import { WorkChips } from './WorkChips'

function Dot() {
  return <span aria-hidden>·</span>
}

/** The muted line under the title: what the branch is, then the change numbers that are not zero. */
function DetailLine({ row }: { row: WorkRow }) {
  const { stats } = row
  const hasLines = stats.additions > 0 || stats.deletions > 0
  const parts = [
    ...(stats.files > 0 ? [<span key="files">{pluralize(stats.files, 'file')}</span>] : []),
    ...(hasLines ? [<span key="lines" aria-label="Lines changed" className="inline-flex gap-1.5 font-mono"><span className="text-green">{formatAdditions(stats.additions)}</span><span className="text-red">{formatDeletions(stats.deletions)}</span></span>] : []),
    ...(stats.ahead > 0 ? [<span key="ahead">{stats.ahead} ahead</span>] : []),
    ...(stats.uncommitted > 0 ? [<span key="uncommitted">{stats.uncommitted} uncommitted</span>] : []),
  ]
  const label = row.prReviewOf ? (row.prReviewOf.author ? `by ${row.prReviewOf.author}` : 'PR review') : row.branch !== null && row.branch !== row.title ? row.branch : null
  if (parts.length === 0 && label === null) return null
  const Icon = row.prReviewOf ? GitPullRequest : GitBranch
  return (
    <p className="m-0 flex min-w-0 flex-wrap items-center gap-x-2 gap-y-0.5 text-[11.5px] text-ink-muted md:flex-nowrap md:overflow-hidden md:whitespace-nowrap">
      <Icon aria-hidden className="size-3.5 shrink-0" />
      {label !== null && <span className={cn('min-w-0 max-w-[calc(100%-1.5rem)] truncate', !row.prReviewOf && 'font-mono')} title={label}>{label}</span>}
      {parts.map((part, index) => (
        <span key={index} className="contents">
          {(index > 0 || label !== null) && <Dot />}
          {part}
        </span>
      ))}
    </p>
  )
}

/** A main checkout's state line: the branch checked out right now, what is uncommitted, how far it is from the remote, and a clear note when it is not on the default branch. */
function MainLine({ row }: { row: WorkRow }) {
  const { stats, main, alsoInWorktree } = row
  return (
    <p className="m-0 flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 text-[11.5px] text-ink-muted">
      <GitBranch aria-hidden className="size-3.5 shrink-0" />
      <span className="min-w-0 truncate font-mono text-ink" title={row.branch ?? 'Detached HEAD'}>{row.branch ?? 'detached HEAD'}</span>
      {main && !main.onDefaultBranch && <Tag size="sm" tone="warn" title={`Checked out here right now; the default branch is ${main.defaultBranch ?? 'unknown'}`}>Not on {main.defaultBranch ?? 'the default branch'}</Tag>}
      {stats.uncommitted > 0 && <Tag size="sm" tone="warn">{stats.uncommitted} uncommitted</Tag>}
      {stats.ahead > 0 && <span>{stats.ahead} ahead</span>}
      {stats.behind > 0 && <span>{stats.behind} behind</span>}
      {alsoInWorktree && (
        <span>
          also in worktree{' '}
          <Link to={worktreeRoute(alsoInWorktree.id)} onClick={(event) => event.stopPropagation()} className="font-semibold text-info-bd underline-offset-4 hover:underline">{alsoInWorktree.name}</Link>
        </span>
      )}
    </p>
  )
}

/** The web app running out of the checkout: a green chip that opens it in a new tab without opening the row. */
export function RunningApp({ url }: { url: string }) {
  const port = url.replace(/^https?:\/\/[^:/]+/, '')
  return (
    <Hint label={`App running at ${url.replace(/^https?:\/\//, '')}`}>
      <a href={url} target="_blank" rel="noreferrer" data-chip="app" onClick={(event: MouseEvent) => event.stopPropagation()} onKeyDown={(event) => event.stopPropagation()} className={cn(tagVariants({ tone: 'ok', size: 'sm' }), 'shrink-0 cursor-pointer no-underline hover:underline focus-visible:underline')}>
        <Play aria-hidden className="size-3! fill-current" />running · {port || url}
      </a>
    </Hint>
  )
}

/**
 * One piece of work: ticket chips and the title, a muted line of numbers, and on the right the chips of what hangs off it (each opens
 * its session). Clicking the row opens its work item page, or its only session. A main checkout is pinned first with its own look,
 * its branch right now and the Start menu; it can't be deleted.
 */
export function WorkListRow({ row, onDisposed }: { row: WorkRow; onDisposed?: () => void }) {
  const navigate = useNavigate()
  const [disposing, setDisposing] = useState(false)
  const { worktree } = row
  const main = row.type === 'main'
  const { to } = row
  function onKeyDown(event: KeyboardEvent<HTMLLIElement>) {
    if (to !== null && event.target === event.currentTarget && (event.key === 'Enter' || event.key === ' ')) {
      event.preventDefault()
      void navigate(to)
    }
  }
  return (
    <li
      role={to !== null ? 'link' : undefined}
      tabIndex={to !== null ? 0 : undefined}
      aria-label={main ? `${row.folder}, main checkout` : row.title}
      data-row={row.type}
      data-href={to ?? undefined}
      onClick={to !== null ? () => void navigate(to) : undefined}
      onKeyDown={onKeyDown}
      className={cn(
        'view-fade flex min-w-0 items-start gap-4 rounded-2xl border-fine border-line px-4 py-3 max-md:flex-col max-md:items-stretch max-md:gap-2',
        main ? 'border-l-4 border-l-yellow bg-paper-2' : 'bg-surface',
        to !== null && 'cursor-pointer transition-colors hover:bg-paper-2 focus-visible:outline-2 focus-visible:outline-focus',
      )}
      title={row.path}
    >
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <div className="flex min-w-0 items-center gap-2.5">
          {main && <House aria-hidden className="size-4 shrink-0" />}
          <TicketStrip tickets={row.tickets} quiet className="shrink-0 py-0 max-md:shrink max-md:max-w-[70%]" />
          <span className="min-w-0 truncate text-sm font-bold" title={main ? row.path : row.title}>{main ? row.folder : row.title}</span>
          {main && <Tag size="sm" className="shrink-0">main checkout</Tag>}
        </div>
        {main ? <MainLine row={row} /> : <DetailLine row={row} />}
      </div>
      <div className="flex min-w-0 max-w-[55%] shrink-0 items-center gap-2.5 max-md:w-full max-md:max-w-none max-md:justify-start">
        {row.appUrl !== null && <RunningApp url={row.appUrl} />}
        <WorkChips chips={row.chips} />
        {row.merged && worktree !== null && (
          <Button size="sm" variant="primary" title="The PR is merged: archive the sessions, remove the worktree and delete the local branch" onClick={(event) => { event.stopPropagation(); setDisposing(true) }} onKeyDown={(event) => event.stopPropagation()}>
            <PackageX aria-hidden />Clean up
          </Button>
        )}
        {main && <StartMenu folder={row.folder} />}
      </div>
      {disposing && worktree !== null && (
        <span className="contents" onClick={(event) => event.stopPropagation()} onKeyDown={(event) => event.stopPropagation()}>
          <DisposeDialog worktree={worktree} onClose={() => setDisposing(false)} onDisposed={() => { setDisposing(false); onDisposed?.() }} />
        </span>
      )}
    </li>
  )
}
