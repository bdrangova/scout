import type { AssignedPrsProblem } from '@scout/shared'
import { ChevronRight, GitPullRequest } from 'lucide-react'
import { Fragment, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { useSearchParams } from 'react-router'
import { ListPageHeader } from '@/components/common/ListPageHeader'
import { ErrorState, LoadingState } from '@/components/sessions/SessionListStates'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { SettingsDialog } from '@/components/worktrees/SettingsDialog'
import { useAssignedPrs } from '@/hooks/useAssignedPrs'
import { formatRelativeTime } from '@/lib/format'
import { matchesLocalSearch, matchesPrSearch } from '@/lib/github'
import { inboxView } from '@/lib/inbox'
import { cn } from '@/lib/utils'
import { AssignedPrRow, LocalPrRow } from './PrRows'

const PROBLEM_COPY: Record<Exclude<AssignedPrsProblem, 'no-repos'>, ReactNode> = {
  'gh-missing': 'Install the GitHub CLI (gh) on this Mac: Scout lists pull requests through it.',
  'not-authenticated': <>Sign in to GitHub: run <code className="font-mono text-xs">gh auth login</code> in a terminal, then refresh.</>,
}

/** One slim line: what is missing or failed, with an optional action on the same line. */
function SlimNote({ tone = 'muted', action, children }: { tone?: 'muted' | 'warn'; action?: ReactNode; children: ReactNode }) {
  return (
    <p role="status" className={cn('m-0 flex flex-wrap items-center gap-x-2 gap-y-1 text-[12.5px]', tone === 'warn' ? 'font-semibold text-warn-bd' : 'text-ink-muted')}>
      <GitPullRequest aria-hidden className="size-3.5 shrink-0" />
      <span>{children}</span>
      {action}
    </p>
  )
}

/** Rows a section shows before the rest scrolls inside it. */
const VISIBLE_ROWS = 5

/** Caps the list at the bottom edge of its `VISIBLE_ROWS`th row (rows wrap, so it is measured, and re-measured on resize). */
function useRowCap(count: number) {
  const ref = useRef<HTMLUListElement>(null)
  const [maxHeight, setMaxHeight] = useState<number | undefined>(undefined)
  useLayoutEffect(() => {
    const list = ref.current
    if (list === null || count <= VISIBLE_ROWS) {
      setMaxHeight(undefined)
      return
    }
    const measure = () => {
      const last = list.children[VISIBLE_ROWS - 1] as HTMLElement | undefined
      if (last !== undefined) setMaxHeight(last.getBoundingClientRect().bottom - list.getBoundingClientRect().top + list.scrollTop)
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(list)
    return () => observer.disconnect()
  }, [count])
  return { ref, maxHeight }
}

/** One row of a section: `matches` the search, `node` is the rendered row. */
interface SectionRow {
  key: string
  matches: boolean
  node: ReactNode
}

const COLLAPSED_KEY = 'scout.assigned-prs.collapsed'

/** Collapsed sections by key, remembered in this browser (a convenience: it may be missing or unavailable). */
function useCollapsed(key: string): [boolean, () => void] {
  const [collapsed, setCollapsed] = useState(() => {
    try {
      return (JSON.parse(window.localStorage.getItem(COLLAPSED_KEY) ?? '[]') as string[]).includes(key)
    } catch {
      return false
    }
  })
  const toggle = () => {
    const next = !collapsed
    setCollapsed(next)
    try {
      const keys = new Set(JSON.parse(window.localStorage.getItem(COLLAPSED_KEY) ?? '[]') as string[])
      if (next) keys.add(key)
      else keys.delete(key)
      window.localStorage.setItem(COLLAPSED_KEY, JSON.stringify([...keys]))
    } catch {
      // Not remembered; the toggle still works.
    }
  }
  return [collapsed, toggle]
}

/** A section with nothing in it is only its header: no list, no box, no caret. */
function EmptySectionHeader({ title }: { title: string }) {
  return (
    <h2 aria-label={title} className="m-0 flex items-center gap-2 text-[13px] font-semibold text-ink-muted">
      <span aria-hidden className="size-4" />
      {title}
      <Badge variant="neutral" title="Nothing waiting">0</Badge>
    </h2>
  )
}

/** One section of PRs waiting for you: a caret collapses it, the badge counts the PRs that match the search. */
function Section({ id, title, rows }: { id: string; title: string; rows: readonly SectionRow[] }) {
  const [collapsed, toggle] = useCollapsed(id)
  const shown = rows.filter((row) => row.matches)
  const { ref: listRef, maxHeight } = useRowCap(shown.length)
  if (shown.length === 0) return <section aria-label={title}><EmptySectionHeader title={title} /></section>
  const listId = `inbox-${id}`
  return (
    <section aria-label={title} className="flex flex-col gap-3">
      <h2 className="m-0 text-[15px] font-bold">
        <button type="button" aria-expanded={!collapsed} aria-controls={listId} onClick={toggle} className="inline-flex cursor-pointer items-center gap-2 rounded-md hover:text-ink-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus">
          <ChevronRight aria-hidden className={cn('size-4 transition-transform motion-reduce:transition-none', !collapsed && 'rotate-90')} />
          {title}
          <Badge variant="neutral">{shown.length}</Badge>
        </button>
      </h2>
      {!collapsed && (
        <div id={listId}>
          <ul ref={listRef} style={{ maxHeight }} className="m-0 flex list-none flex-col gap-2.5 overflow-y-auto overscroll-contain p-0">{shown.map((row) => <Fragment key={row.key}>{row.node}</Fragment>)}</ul>
        </div>
      )}
    </section>
  )
}

/**
 * The Inbox: other people's PRs waiting for your review, under one header row (title, when it was fetched, refresh, search): Assigned to
 * me, one section per configured team, then Other (reviews you set up that have not started). A section with nothing in it is just
 * its header. A GitHub problem (gh missing or signed out, no repos, a repo that failed) is one slim line. Your own PRs are on Work
 * (the PR chip), and a review you started moves there too.
 */
export function InboxList() {
  const { data, error, busy, refresh, reload } = useAssignedPrs()
  const [settingsOpen, setSettingsOpen] = useState(false)
  // The search is in the URL (`?q=`), like Work's: a reload or a shared link keeps it, and the Back button skips it.
  const [params, setParams] = useSearchParams()
  const query = params.get('q') ?? ''
  const setQuery = (value: string) => setParams((current) => { const next = new URLSearchParams(current); if (value === '') next.delete('q'); else next.set('q', value); return next }, { replace: true })

  // The same head as Work's: the title, then a row with when it was fetched at the left and the refresh and search at the right.
  const header = (
    <ListPageHeader
      title="Inbox"
      start={data && (
        <span className="text-xs font-medium text-ink-muted">
          Fetched <time dateTime={data.fetchedAt} title={new Date(data.fetchedAt).toLocaleString()}>{formatRelativeTime(data.fetchedAt)}</time>
        </span>
      )}
      refresh={{ busy, label: 'Refresh PRs', onClick: refresh }}
      search={{ query, onQuery: setQuery, placeholder: 'Search PRs…', label: 'Search PRs', title: 'Search by title, repository, number or author' }}
    />
  )

  if (data === null) {
    return <div className="flex flex-col gap-[18px]">{header}{error ? <ErrorState message={`Couldn't load the PRs: ${error.message}`} onRetry={reload} /> : <LoadingState label="Loading PRs…" rows={5} />}</div>
  }
  const view = inboxView(data)
  const prRows = (prs: typeof view.assigned, showReviewers: boolean): SectionRow[] =>
    prs.map((pr) => ({ key: pr.url, matches: matchesPrSearch(pr, query), node: <AssignedPrRow pr={pr} showReviewers={showReviewers} onChanged={reload} /> }))
  const otherRows: SectionRow[] = view.other.map((row) => ({ key: row.session.id, matches: matchesLocalSearch(row, query), node: <LocalPrRow row={row} onChanged={reload} /> }))
  const failed = data.errors.map((entry) => entry.repo)

  return (
    <div className="flex flex-col gap-[18px]">
      {header}
      {error && <SlimNote tone="warn">{`Couldn't refresh: ${error.message}`}</SlimNote>}
      {data.problem === 'no-repos' ? (
        <SlimNote action={<Button variant="link" onClick={() => setSettingsOpen(true)} className="text-xs">Add repositories</Button>}>No repositories followed yet: pick the GitHub repositories Scout should watch.</SlimNote>
      ) : data.problem !== null ? (
        <SlimNote tone="warn">{PROBLEM_COPY[data.problem]}</SlimNote>
      ) : (
        failed.length > 0 && <SlimNote tone="warn">{`Couldn't load ${failed.join(', ')}.`}</SlimNote>
      )}
      {data.problem === null && (
        <>
          <Section id="mine" title="Assigned to me" rows={prRows(view.assigned, false)} />
          {view.teams.map((team) => <Section key={team.id} id={`team-${team.id}`} title={team.name} rows={prRows(team.prs, true)} />)}
        </>
      )}
      <Section id="other" title="Other" rows={otherRows} />
      <SettingsDialog open={settingsOpen} onOpenChange={setSettingsOpen} section="github" onSaved={reload} />
    </div>
  )
}
