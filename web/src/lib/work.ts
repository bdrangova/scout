import type { LooseCheckout, MainCheckout, PrSummary, SessionListItem, SessionStatus, Ticket, WorktreeListResponse, WorktreeSummary } from '@scout/shared'
import { safePrUrl } from '@/components/layout/pr-url'
import { pluralize } from './format'
import { evidenceRunRoute, sessionRoute, worktreeRoute } from './paths'
import { isLiveSummary, statusSourceOf, statusWord, type LiveSummary } from './session-status'
import { STATUS_TONE, type Tone } from './status-tone'

/** The pills above the Work list. */
export type WorkFilter = 'all' | 'needs-me' | 'development' | 'tests' | 'pr-reviews' | 'merged' | 'archived'

export const WORK_FILTERS: readonly { id: WorkFilter; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'needs-me', label: 'Needs me' },
  { id: 'development', label: 'Development' },
  { id: 'tests', label: 'Test runs' },
  { id: 'pr-reviews', label: 'PR reviews' },
  { id: 'merged', label: 'Merged' },
  { id: 'archived', label: 'Archived' },
]

export function parseWorkFilter(value: string | null): WorkFilter {
  return WORK_FILTERS.find((filter) => filter.id === value)?.id ?? 'all'
}

/** What hangs off a piece of work: a development session, a test run, a PR, or a PR review's findings. */
export interface WorkChip {
  key: string
  kind: 'changes' | 'tests' | 'pr' | 'findings'
  /** each chip is named after the page it opens: `Changes · In progress` (the Changes tab), `Findings 3` (a PR review's Findings tab), `Test run · 2 pass 2 fail`, `PR #127 · open` (GitHub). */
  text: string
  tone: Tone
  /** Web route of the session the chip opens; null for a PR (it opens GitHub). A `tests` chip of work that has a development session opens that session's Evidence tab on the run. */
  to: string | null
  /** The title of the session the chip stands for (several chips can read alike); null for a PR. */
  sessionTitle: string | null
  /** The PR on GitHub (only for a `pr` chip with a plain github.com pull URL). */
  href: string | null
}

export interface WorkStats {
  files: number
  additions: number
  deletions: number
  ahead: number
  behind: number
  uncommitted: number
}

export interface WorkRow {
  key: string
  type: 'main' | 'worktree' | 'loose'
  /** The session's title (or the folder name of a main checkout); the branch name when there is no session. */
  title: string
  tickets: readonly Ticket[]
  branch: string | null
  /** The folder name: of the main checkout, the worktree, or the checkout the sessions work in. */
  folder: string
  /** Absolute path, shown as a tooltip only. */
  path: string
  stats: WorkStats
  chips: readonly WorkChip[]
  /** Where clicking the row goes; null for a row with no work item page and not exactly one session. */
  to: string | null
  /** Newest session activity (ms); 0 when there are no sessions. */
  updatedAt: number
  needsMe: boolean
  hasTests: boolean
  /** A PR review of someone else's PR (no development session): who wrote it, null when the report does not say. */
  prReviewOf: { author: string | null } | null
  /** Main checkout rows only. */
  main: { defaultBranch: string | null; onDefaultBranch: boolean } | null
  /** Main checkout rows: the worktree that has the same branch, whose row carries the sessions. */
  alsoInWorktree: { id: string; name: string } | null
  /** The web app running out of the checkout (`http://localhost:<port>`); null when none is. */
  appUrl: string | null
  /** Its PR is merged on GitHub: the work is finished and can be cleaned up. */
  merged: boolean
  /** Worktree rows only: the worktree, for Dispose. */
  worktree: { id: string; name: string } | null
  /** All the lower-case text the search looks in. */
  search: string
}

/** `QI-1: Title` becomes `Title` when `QI-1` is one of the tickets (the chips already show it). */
export function titleWithoutTicket(title: string, tickets: readonly Ticket[]): string {
  const prefix = tickets.find((ticket) => title.startsWith(`${ticket.key}: `))
  return prefix ? title.slice(prefix.key.length + 2) : title
}

/** Session status words for the chips; `Sent` instead of "Changes sent" because the chip already says Changes. */
function changesWord(session: LiveSummary): string {
  const source = statusSourceOf(session)
  return source.status === 'sent' ? 'Sent' : statusWord(source)
}

function testsText(session: Extract<LiveSummary, { kind: 'test-run' }>): string {
  const { pass, fail, scenarios } = session.counts
  const parts = [...(pass > 0 ? [`${pass} pass`] : []), ...(fail > 0 ? [`${fail} fail`] : [])]
  return `Test run · ${parts.length > 0 ? parts.join(' ') : pluralize(scenarios, 'scenario')}`
}

function sessionChip(session: LiveSummary, workspaceId?: string): WorkChip {
  const kind = session.kind ?? 'code-review'
  if (session.kind === 'test-run') {
    const to = workspaceId === undefined ? sessionRoute(kind, session.id) : evidenceRunRoute(workspaceId, session.id)
    const { fail, pass } = session.counts
    return { key: session.id, kind: 'tests', text: testsText(session), tone: fail > 0 ? 'err' : pass > 0 ? 'ok' : 'neutral', to, sessionTitle: session.title, href: null }
  }
  // A PR review with a report opens its Findings tab and is named after it; without one it opens Changes, like a development session.
  const findings = session.kind === 'pr-review' ? session.prReview?.findings : undefined
  if (findings !== undefined) {
    return { key: session.id, kind: 'findings', text: `Findings ${findings}`, tone: findings > 0 ? 'warn' : 'neutral', to: sessionRoute(kind, session.id, 'evidence'), sessionTitle: session.title, href: null }
  }
  return { key: session.id, kind: 'changes', text: `Changes · ${changesWord(session)}`, tone: STATUS_TONE.session(session.status).tone, to: sessionRoute(kind, session.id), sessionTitle: session.title, href: null }
}

function prChip(pr: PrSummary): WorkChip {
  return { key: `pr-${pr.number}`, kind: 'pr', text: `PR #${pr.number} · ${pr.state}`, tone: pr.state === 'merged' ? 'ok' : pr.state === 'closed' ? 'neutral' : 'info', to: null, sessionTitle: null, href: safePrUrl(pr.url) }
}

/** Does the session wait for the reviewer: not yet looked at, partly reviewed, ready to send, changed since sent, or a run with scenarios left. */
export function sessionNeedsMe(session: LiveSummary): boolean {
  const source = statusSourceOf(session)
  const status: SessionStatus = source.status
  if (status === 'approved') return false
  if (status === 'in-progress' || status === 'ready' || status === 'updated') return true
  if (session.kind === 'test-run' && session.reviewed < session.total) return true
  return status === 'unreviewed' && source.progress.total > 0
}

const time = (session: LiveSummary): number => Date.parse(session.updatedAt)

interface Checkout {
  path: string
  name: string
  branch: string | null
  ticket: string | null
  ahead: number | null
  behind: number | null
  stats: { files: number; additions: number; deletions: number }
  uncommitted: number
  appUrl?: string | null
}

function statsOf(checkout: Checkout): WorkStats {
  return { ...checkout.stats, ahead: checkout.ahead ?? 0, behind: checkout.behind ?? 0, uncommitted: checkout.uncommitted }
}

/** The development session's title first (it names the work), then a test run's, then a PR review's; newest first within a kind. */
function pickTitleSession(sessions: readonly LiveSummary[]): LiveSummary | undefined {
  for (const kind of ['code-review', 'test-run', 'pr-review'] as const) {
    const found = sessions.find((session) => (session.kind ?? 'code-review') === kind)
    if (found) return found
  }
  return undefined
}

function buildRow(type: WorkRow['type'], key: string, checkout: Checkout, sessions: readonly LiveSummary[], extra: Partial<Pick<WorkRow, 'to' | 'main' | 'alsoInWorktree' | 'folder' | 'worktree'>> & { pr?: PrSummary | null } = {}): WorkRow {
  const titleSession = pickTitleSession(sessions)
  const tickets: Ticket[] = []
  for (const session of sessions) for (const ticket of session.tickets) if (!tickets.some((known) => known.key === ticket.key)) tickets.push(ticket)
  if (checkout.ticket !== null && !tickets.some((known) => known.key === checkout.ticket)) tickets.push({ key: checkout.ticket, url: null })
  const title = titleSession ? titleWithoutTicket(titleSession.title, titleSession.tickets) : (checkout.branch ?? checkout.name)

  const prs = new Map<number, PrSummary>()
  for (const session of sessions) if (session.kind !== 'test-run' && session.pr) prs.set(session.pr.number, session.pr)
  // The checkout's own PR comes from GitHub, so its state is fresher than a session's last sync.
  if (extra.pr) prs.set(extra.pr.number, extra.pr)
  // A test run of work that has a development session opens inside that session's Evidence tab.
  const workspace = sessions.find((session) => (session.kind ?? 'code-review') === 'code-review')
  const chips = [...sessions.map((session) => sessionChip(session, workspace?.id)), ...[...prs.values()].map(prChip)]

  const prReviews = sessions.filter((session) => session.kind === 'pr-review')
  const hasDevelopment = sessions.some((session) => (session.kind ?? 'code-review') === 'code-review')
  const prReviewOf = prReviews.length > 0 && !hasDevelopment ? { author: prReviews[0]?.kind === 'pr-review' ? (prReviews[0].prReview?.author ?? null) : null } : null

  const folder = extra.folder ?? checkout.name
  const search = [title, folder, checkout.branch ?? '', ...tickets.map((ticket) => ticket.key), ...sessions.map((session) => session.title), prReviewOf?.author ?? ''].join(' ').toLowerCase()
  return {
    key,
    type,
    title,
    tickets,
    branch: checkout.branch,
    folder,
    path: checkout.path,
    stats: statsOf(checkout),
    chips,
    to: extra.to ?? (sessions.length === 1 && sessions[0] ? sessionRoute(sessions[0].kind ?? 'code-review', sessions[0].id) : null),
    updatedAt: sessions.reduce((newest, session) => Math.max(newest, time(session)), 0),
    needsMe: sessions.some(sessionNeedsMe),
    hasTests: sessions.some((session) => session.kind === 'test-run'),
    prReviewOf,
    main: extra.main ?? null,
    alsoInWorktree: extra.alsoInWorktree ?? null,
    appUrl: checkout.appUrl ?? null,
    merged: [...prs.values()].some((pr) => pr.state === 'merged'),
    worktree: extra.worktree ?? null,
    search,
  }
}

/** Other checkouts of one repository on one branch are one piece of work. A folder git cannot read stays by itself. */
function groupLoose(loose: readonly LooseCheckout[]): { first: LooseCheckout; sessionIds: string[] }[] {
  const groups = new Map<string, { first: LooseCheckout; sessionIds: string[] }>()
  for (const checkout of loose) {
    const key = checkout.branch === null ? `path\0${checkout.path}` : `${checkout.mainRepo ?? checkout.path}\0${checkout.branch}`
    const group = groups.get(key)
    if (group) group.sessionIds.push(...checkout.sessionIds)
    else groups.set(key, { first: checkout, sessionIds: [...checkout.sessionIds] })
  }
  return [...groups.values()]
}

function sessionsOf(ids: readonly string[], byId: ReadonlyMap<string, LiveSummary>): LiveSummary[] {
  return ids.flatMap((id) => {
    const found = byId.get(id)
    return found ? [found] : []
  })
}

function byNewest(a: LiveSummary, b: LiveSummary): number {
  return time(b) - time(a)
}

function mainRow(main: MainCheckout, worktrees: readonly WorktreeSummary[], byId: ReadonlyMap<string, LiveSummary>): WorkRow {
  const twin = main.branch === null ? undefined : worktrees.find((worktree) => worktree.branch === main.branch)
  // Its sessions belong to the worktree row that has the same branch: they are not shown twice.
  const sessions = twin ? [] : sessionsOf(main.sessionIds, byId).sort(byNewest)
  return buildRow('main', `main:${main.path}`, main, sessions, {
    folder: main.name,
    main: { defaultBranch: main.defaultBranch, onDefaultBranch: main.onDefaultBranch },
    alsoInWorktree: twin ? { id: twin.id, name: twin.name } : null,
  })
}

export interface WorkModel {
  /** Every row, main checkouts pinned first, then the newest activity. */
  rows: readonly WorkRow[]
}

/**
 * One row per piece of work, a (repository, branch) pair: every linked worktree, the main checkout of each repository (pinned
 * first, always) and every other checkout a live session works in, grouped by repository and branch. Sessions the server did not
 * place anywhere (or that failed to load) are left out.
 */
export function buildWork(response: WorktreeListResponse, sessions: readonly SessionListItem[]): WorkModel {
  const byId = new Map(sessions.filter(isLiveSummary).map((session) => [session.id, session]))
  const mains = response.mainCheckouts.map((main) => mainRow(main, response.items, byId))
  const worktrees = response.items.map((worktree) => {
    // A main checkout on the worktree's branch hands its sessions over (see `mainRow`).
    const handed = response.mainCheckouts.filter((main) => main.branch !== null && main.branch === worktree.branch).flatMap((main) => main.sessionIds)
    const own = sessionsOf([...worktree.sessionIds, ...handed], byId).sort(byNewest)
    return buildRow('worktree', `worktree:${worktree.id}`, worktree, own, { to: worktreeRoute(worktree.id), pr: worktree.pr, worktree: { id: worktree.id, name: worktree.name } })
  })
  const loose = groupLoose(response.looseCheckouts).map(({ first, sessionIds }) => buildRow('loose', `loose:${first.path}:${first.branch ?? ''}`, first, sessionsOf(sessionIds, byId).sort(byNewest)))
  // A loose checkout nobody works in any more (its sessions are archived or broken) is no work.
  const others = [...worktrees, ...loose.filter((row) => row.chips.length > 0)].sort((a, b) => b.updatedAt - a.updatedAt || a.title.localeCompare(b.title))
  return { rows: [...mains, ...others] }
}

export function matchesWorkFilter(row: WorkRow, filter: WorkFilter): boolean {
  if (filter === 'needs-me') return row.needsMe
  if (filter === 'development') return row.chips.some((chip) => chip.kind === 'changes')
  if (filter === 'tests') return row.hasTests
  if (filter === 'pr-reviews') return row.chips.some((chip) => chip.kind === 'findings')
  if (filter === 'merged') return row.merged
  return filter !== 'archived'
}

/** Every search word must be in the row's text. */
export function matchesWorkSearch(row: Pick<WorkRow, 'search'>, query: string): boolean {
  const words = query.toLowerCase().trim().split(/\s+/).filter(Boolean)
  return words.every((word) => row.search.includes(word))
}
