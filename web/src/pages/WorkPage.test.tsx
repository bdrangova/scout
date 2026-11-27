import type { ArchivedSession, LooseCheckout, MainCheckout, WorktreeListResponse } from '@scout/shared'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { sessionSummary, testRunSummary, worktreeSummary } from '@/test/fixtures'
import { AppShell } from '@/components/shell/AppShell'
import { mockViewportWidth } from '@/test/viewport'
import { stubEventSource } from '@/test/mock-event-source'
import { calls, json, stubApi } from '@/test/worktree-api'
import { ThemeProvider } from '@/theme'
import { WorkPage } from './WorkPage'

vi.mock('sonner', () => ({ toast: { error: vi.fn(), info: vi.fn(), success: vi.fn(), warning: vi.fn() } }))

const FOLDER = '/Users/bojana/worktrees'
const MAIN_PATH = '/Users/bojana/Projects/qbdvision'
const NO_GITHUB = { repos: [], teams: [] }
const DEV_ID = '20261026-0900-qi-15472-trial-bar-aaaa'
const RUN_ID = '20261026-0930-qi-15472-run-bbbb'
const REVIEW_ID = '20261026-1000-qi-15472-review-cccc'
const OTHER_DEV_ID = '20261027-0900-qi-15410-bulk-export-dddd'
const LOOSE_RUN_ID = '20261027-0930-spike-run-eeee'
const LOOSE_PR_ID = '20261028-0900-their-pr-ffff'
const MAIN_DEV_ID = '20261029-0900-ops-7-rotate-key-1111'

const TRIAL = worktreeSummary({
  id: 'aaaaaaaaaaaa',
  name: 'trial-bar',
  sessions: { 'code-review': 1, 'pr-review': 0, 'test-run': 1 },
  sessionIds: [DEV_ID, RUN_ID],
})
const BULK = worktreeSummary({ id: 'bbbbbbbbbbbb', name: 'bulk-export', branch: 'bojana-qi-15410-bulk-export', ticket: 'QI-15410', uncommitted: 4, ahead: 0, behind: 0, stats: { files: 0, additions: 0, deletions: 0 }, sessionIds: [] })
const FREE = worktreeSummary({ id: 'cccccccccccc', name: 'spike', branch: null, ticket: null, baseRef: null, ahead: null, behind: null, stats: { files: 0, additions: 0, deletions: 0 }, sessionIds: [] })

function main(patch: Partial<MainCheckout> = {}): MainCheckout {
  return {
    path: MAIN_PATH,
    name: 'qbdvision',
    branch: 'master',
    ticket: null,
    baseRef: 'origin/master',
    ahead: 0,
    behind: 0,
    stats: { files: 0, additions: 0, deletions: 0 },
    uncommitted: 0,
    sessionIds: [],
    defaultBranch: 'master',
    onDefaultBranch: true,
    ...patch,
  }
}

function loose(path: string, patch: Partial<LooseCheckout> = {}): LooseCheckout {
  return { path, name: path.split('/').at(-1) ?? path, branch: 'feature/x', ticket: null, baseRef: 'origin/master', ahead: 0, behind: 0, stats: { files: 0, additions: 0, deletions: 0 }, uncommitted: 0, sessionIds: [], mainRepo: path, ...patch }
}

const DEV = sessionSummary({
  id: DEV_ID,
  title: 'QI-15472: Trial countdown bar',
  tickets: [{ key: 'QI-15472', url: null }],
  status: 'in-progress',
  progress: { reviewed: 2, total: 8 },
  updatedAt: '2026-10-26T10:00:00.000Z',
  pr: { number: 812, url: 'https://github.com/qbd/qbd/pull/812', state: 'open', title: 'Trial bar', baseRef: 'master', headRef: 'bojana-qi-15472-trial-bar', updatedAt: '2026-10-20T10:00:00.000Z' },
})
const RUN = testRunSummary({ id: RUN_ID, title: 'QI-15472: Trial bar test run', counts: { scenarios: 4, pass: 2, fail: 2, gap: 0, na: 0, blocked: 0, uncertain: 0, planned: 0 }, reviewed: 0, total: 4, updatedAt: '2026-10-26T09:30:00.000Z' })
const REVIEW = sessionSummary({ id: REVIEW_ID, kind: 'pr-review', title: 'Trial bar PR review', status: 'unreviewed', updatedAt: '2026-10-26T09:00:00.000Z', prReview: { findings: 3, author: 'mira-chen' } })
const OTHER_DEV = sessionSummary({ id: OTHER_DEV_ID, title: 'Bulk export of batch records', status: 'approved', progress: { reviewed: 5, total: 5 }, updatedAt: '2026-10-27T09:00:00.000Z' })
const LOOSE_RUN = testRunSummary({ id: LOOSE_RUN_ID, title: 'Spike test run', run: { repo: '/tmp/spike', feature: null, area: null }, counts: { scenarios: 2, pass: 2, fail: 0, gap: 0, na: 0, blocked: 0, uncertain: 0, planned: 0 }, status: 'approved', reviewed: 2, total: 2, updatedAt: '2026-10-27T09:30:00.000Z' })
const LOOSE_PR = sessionSummary({ id: LOOSE_PR_ID, kind: 'pr-review', title: 'Their PR: tighten the grid', status: 'in-progress', progress: { reviewed: 1, total: 4 }, updatedAt: '2026-10-28T09:00:00.000Z', prReview: { findings: 1, author: 'hubot' } })
const MAIN_DEV = sessionSummary({ id: MAIN_DEV_ID, title: 'OPS-7: Rotate the signing key', tickets: [{ key: 'OPS-7', url: null }], status: 'sent', updatedAt: '2026-10-29T09:00:00.000Z' })

const ARCHIVED: ArchivedSession = {
  id: '20260920-0800-qi-15301-workspace-export-a7c1',
  title: 'QI-15301: Workspace export',
  tickets: [{ key: 'QI-15301', url: null }],
  repo: { path: MAIN_PATH, branch: 'feature/export', baseRef: 'origin/master' },
  createdAt: '2026-09-20T08:00:00.000Z',
  updatedAt: '2026-09-20T09:00:00.000Z',
  archivedAt: '2026-09-21T09:00:00.000Z',
  done: false,
}

function list(patch: Partial<WorktreeListResponse> = {}): WorktreeListResponse {
  return {
    folders: [FOLDER],
    items: [TRIAL, BULK, FREE],
    mainCheckouts: [main({ branch: 'feature/rotate', onDefaultBranch: false, uncommitted: 2, ahead: 1, behind: 3, sessionIds: [MAIN_DEV_ID] })],
    looseCheckouts: [loose('/tmp/other-repo', { branch: 'feature/bulk', mainRepo: '/tmp/other-repo', sessionIds: [OTHER_DEV_ID], stats: { files: 5, additions: 40, deletions: 2 } }), loose('/tmp/spike', { branch: null, mainRepo: null, sessionIds: [LOOSE_RUN_ID] }), loose('/tmp/their-pr', { branch: 'hubot/grid', sessionIds: [LOOSE_PR_ID] })],
    errors: [],
    ...patch,
  }
}

const ROUTES = {
  'GET /api/worktrees': () => json(200, list()),
  'GET /api/sessions': () => json(200, [DEV, RUN, REVIEW, OTHER_DEV, LOOSE_RUN, LOOSE_PR, MAIN_DEV]),
  'GET /api/sessions/archived': () => json(200, [ARCHIVED]),
}

function Probe() {
  const location = useLocation()
  return <p data-testid="location">{location.pathname + location.search}</p>
}

function renderPage(url = '/') {
  stubEventSource()
  return render(
    <ThemeProvider>
      <MemoryRouter initialEntries={[url]}>
        <Probe />
        <Routes>
          <Route element={<AppShell />}>
            <Route path="/" element={<WorkPage />} />
            <Route path="/w/:id" element={<p>Detail route</p>} />
            <Route path="/s/:id" element={<p>Session route</p>} />
            <Route path="/t/:id" element={<p>Run route</p>} />
            <Route path="/pr" element={<p>Inbox route</p>} />
          </Route>
        </Routes>
      </MemoryRouter>
    </ThemeProvider>,
  )
}

/** The row's own title, the way the list names it. */
const rowNames = () => [...document.querySelectorAll('[data-row]')].map((row) => row.getAttribute('aria-label'))

describe('WorkPage', () => {
  beforeEach(() => mockViewportWidth(1440))
  afterEach(() => {
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
    vi.clearAllMocks()
  })

  it('asks for folders when there is nothing at all, and saves them from the Settings dialog', async () => {
    let saved = { worktreeFolders: [] as string[], github: NO_GITHUB }
    let current = list({ folders: [], items: [], mainCheckouts: [], looseCheckouts: [] })
    const fetchMock = stubApi({
      ...ROUTES,
      'GET /api/worktrees': () => json(200, current),
      'GET /api/sessions': () => json(200, []),
      'GET /api/settings': () => json(200, saved),
      'PUT /api/settings': (init) => {
        saved = JSON.parse(String(init?.body)) as typeof saved
        current = list({ items: [TRIAL], mainCheckouts: [], looseCheckouts: [] })
        return json(200, saved)
      },
    })
    renderPage()
    const user = userEvent.setup()
    expect(await screen.findByText('No worktree folders')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Add folders in Settings' }))
    const dialog = await screen.findByRole('dialog', { name: 'Settings' })
    await user.type(await within(dialog).findByLabelText('New folder path'), `${FOLDER}/{Enter}`)
    await user.click(within(dialog).getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Settings' })).not.toBeInTheDocument())
    const put = fetchMock.mock.calls.find(([, init]) => init?.method === 'PUT')
    expect(JSON.parse(String(put?.[1]?.body))).toEqual({ worktreeFolders: [FOLDER], github: NO_GITHUB })
    expect(await screen.findByRole('link', { name: 'bojana-qi-15472-trial-bar' })).toBeInTheDocument()
  })

  it('pins the main checkout first: folder, label, the branch right now, uncommitted, ahead and behind, and a note off the default branch', async () => {
    stubApi(ROUTES)
    renderPage()
    const row = await screen.findByRole('link', { name: 'qbdvision, main checkout' })
    expect(rowNames()[0]).toBe('qbdvision, main checkout')
    expect(row).toHaveAttribute('data-row', 'main')
    expect(within(row).getByText('main checkout')).toBeInTheDocument()
    expect(within(row).getByText('feature/rotate')).toBeInTheDocument()
    expect(within(row).getByText('Not on master')).toBeInTheDocument()
    expect(within(row).getByText('2 uncommitted')).toBeInTheDocument()
    expect(within(row).getByText('1 ahead')).toBeInTheDocument()
    expect(within(row).getByText('3 behind')).toBeInTheDocument()
    // It has no delete, and carries its sessions as chips and the Start menu.
    expect(within(row).queryByRole('button', { name: /Delete|Archive/ })).not.toBeInTheDocument()
    expect(within(row).getByRole('link', { name: 'Changes · Sent' })).toHaveAttribute('href', `/s/${MAIN_DEV_ID}`)
    await userEvent.setup().click(within(row).getByRole('button', { name: 'Start a session in qbdvision' }))
    expect(await screen.findByRole('menuitem', { name: /Development review/ })).toHaveTextContent('/scout-development-review')
  })

  it('says nothing about the default branch while the main checkout is on it, and omits zero counts', async () => {
    stubApi({ ...ROUTES, 'GET /api/worktrees': () => json(200, list({ mainCheckouts: [main()] })) })
    renderPage()
    const row = await screen.findByLabelText('qbdvision, main checkout')
    expect(within(row).queryByText(/Not on/)).not.toBeInTheDocument()
    expect(within(row).queryByText(/uncommitted|ahead|behind/)).not.toBeInTheDocument()
  })

  it('shows one row per piece of work with chips for what hangs off it, newest activity first', async () => {
    stubApi(ROUTES)
    renderPage()
    const trial = await screen.findByRole('link', { name: 'Trial countdown bar' })
    expect(trial).toHaveAttribute('data-href', '/w/aaaaaaaaaaaa')
    expect(within(trial).getByText('QI-15472')).toBeInTheDocument()
    // Muted line: only the non-zero parts.
    expect(within(trial).getByText('bojana-qi-15472-trial-bar')).toBeInTheDocument()
    expect(within(trial).getByText('8 files')).toBeInTheDocument()
    expect(within(trial).getByText('+272')).toBeInTheDocument()
    expect(within(trial).getByText('3 ahead')).toBeInTheDocument()
    expect(within(trial).queryByText(/behind|uncommitted/)).not.toBeInTheDocument()
    // Chips.
    expect(within(trial).getByRole('link', { name: 'Changes · In progress' })).toHaveAttribute('href', `/s/${DEV_ID}`)
    // A run of work that has a development session opens inside that session's Evidence tab.
    expect(within(trial).getByRole('link', { name: 'Test run · 2 pass 2 fail' })).toHaveAttribute('href', `/s/${DEV_ID}/evidence?run=${RUN_ID}`)
    const pr = within(trial).getByRole('link', { name: 'PR #812 · open' })
    expect(pr).toHaveAttribute('href', 'https://github.com/qbd/qbd/pull/812')
    expect(pr).toHaveAttribute('target', '_blank')
    // Rows without sessions are titled with their branch.
    const bulk = screen.getByRole('link', { name: 'bojana-qi-15410-bulk-export' })
    expect(within(bulk).getByText('4 uncommitted')).toBeInTheDocument()
    expect(within(bulk).queryByRole('list', { name: 'Sessions' })).not.toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'spike' })).toBeInTheDocument()
    // Newest work first after the pinned main checkout; rows without any session last, by name.
    expect(rowNames()).toEqual(['qbdvision, main checkout', 'Their PR: tighten the grid', 'Spike test run', 'Bulk export of batch records', 'Trial countdown bar', 'bojana-qi-15410-bulk-export', 'spike'])
  })

  it('does not print folder paths or session ids, and has no row buttons for archive, approve or delete, nor a layout toggle', async () => {
    stubApi(ROUTES)
    renderPage()
    await screen.findByRole('link', { name: 'Trial countdown bar' })
    const main = screen.getByRole('main')
    expect(main).not.toHaveTextContent(FOLDER)
    expect(main).not.toHaveTextContent(DEV_ID)
    expect(within(screen.getByRole('list', { name: 'Work' })).queryByRole('button', { name: /Archive|Approve|Done|Delete/ })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Grid view' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'List view' })).not.toBeInTheDocument()
  })

  it('shows a PR review of someone else\'s PR with a PR icon and the author instead of the branch', async () => {
    stubApi(ROUTES)
    renderPage()
    const row = await screen.findByRole('link', { name: 'Their PR: tighten the grid' })
    expect(within(row).getByText('by hubot')).toBeInTheDocument()
    expect(within(row).queryByText('hubot/grid')).not.toBeInTheDocument()
    expect(within(row).getByRole('link', { name: 'Findings 1' })).toHaveAttribute('href', `/s/${LOOSE_PR_ID}/evidence`)
    // A development row keeps its branch.
    expect(within(screen.getByRole('link', { name: 'Trial countdown bar' })).getByText('bojana-qi-15472-trial-bar')).toBeInTheDocument()
  })

  it('opens the work item page from a worktree row, and the only session from a row without one; a chip opens its own session', async () => {
    stubApi(ROUTES)
    renderPage()
    const user = userEvent.setup()
    await user.click(await screen.findByRole('link', { name: 'Trial countdown bar' }))
    expect(await screen.findByText('Detail route')).toBeInTheDocument()
    expect(screen.getByTestId('location')).toHaveTextContent('/w/aaaaaaaaaaaa')
  })

  it('opens the only session of a row that is not a worktree, and a chip opens that session instead of the row', async () => {
    stubApi(ROUTES)
    const { unmount } = renderPage()
    const user = userEvent.setup()
    await user.click(await screen.findByRole('link', { name: 'Spike test run' }))
    expect(await screen.findByText('Run route')).toBeInTheDocument()
    unmount()
    stubApi(ROUTES)
    renderPage()
    const trial = await screen.findByRole('link', { name: 'Trial countdown bar' })
    await user.click(within(trial).getByRole('link', { name: 'Test run · 2 pass 2 fail' }))
    await waitFor(() => expect(screen.getByTestId('location')).toHaveTextContent(`/s/${DEV_ID}/evidence?run=${RUN_ID}`))
  })

  it('groups the sessions of one repository and branch into one row, not clickable when it has several', async () => {
    const second = sessionSummary({ id: '20261030-0900-bulk-two-2222', title: 'Bulk export second look', status: 'unreviewed', updatedAt: '2026-10-30T09:00:00.000Z' })
    stubApi({
      ...ROUTES,
      'GET /api/worktrees': () => json(200, list({ looseCheckouts: [loose('/tmp/a/repo', { branch: 'feature/bulk', mainRepo: '/tmp/a/repo', sessionIds: [OTHER_DEV_ID] }), loose('/tmp/b/repo', { branch: 'feature/bulk', mainRepo: '/tmp/a/repo', sessionIds: [second.id] })] })),
      'GET /api/sessions': () => json(200, [DEV, RUN, OTHER_DEV, second]),
    })
    renderPage()
    const row = await screen.findByLabelText('Bulk export second look')
    expect(within(row).getByRole('link', { name: 'Changes · Approved' })).toHaveAttribute('href', `/s/${OTHER_DEV_ID}`)
    expect(within(row).getByRole('link', { name: 'Changes · Awaiting review' })).toHaveAttribute('href', `/s/${second.id}`)
    expect(row).not.toHaveAttribute('role', 'link')
    expect(rowNames().filter((name) => name?.startsWith('Bulk export'))).toHaveLength(1)
  })

  it('moves the rest of the chips into a +N menu', async () => {
    const many = Array.from({ length: 6 }, (_, index) => sessionSummary({ id: `20261030-09${index}0-many-${index}${index}${index}${index}`, title: index === 5 ? 'Many' : `Many draft ${index}`, status: 'unreviewed', updatedAt: `2026-10-30T09:0${index}:00.000Z` }))
    stubApi({
      ...ROUTES,
      'GET /api/worktrees': () => json(200, list({ items: [], mainCheckouts: [], looseCheckouts: [loose('/tmp/many', { sessionIds: many.map((session) => session.id) })] })),
      'GET /api/sessions': () => json(200, many),
    })
    renderPage()
    const row = await screen.findByLabelText('Many')
    const chips = within(row).getAllByRole('link', { name: /^Changes/ })
    expect(chips).toHaveLength(4)
    const user = userEvent.setup()
    // Chips that read alike are told apart by the title of their session, in the shared tooltip.
    await user.hover(chips[1]!)
    expect(await screen.findByText('Many draft 4', undefined, { timeout: 2000 })).toBeInTheDocument()
    await user.click(within(row).getByRole('button', { name: '2 more sessions' }))
    const items = await screen.findAllByRole('menuitem')
    expect(items).toHaveLength(2)
    expect(items.map((item) => item.textContent)).toEqual(['Changes · Awaiting reviewMany draft 1', 'Changes · Awaiting reviewMany draft 0'])
  })

  it('shows a main checkout whose branch has a worktree without its sessions twice: "also in worktree" links there', async () => {
    stubApi({
      ...ROUTES,
      'GET /api/worktrees': () => json(200, list({ items: [{ ...TRIAL, sessionIds: [DEV_ID] }], mainCheckouts: [main({ branch: TRIAL.branch, sessionIds: [RUN_ID] })], looseCheckouts: [] })),
    })
    renderPage()
    const row = await screen.findByLabelText('qbdvision, main checkout')
    expect(within(row).getByRole('link', { name: 'trial-bar' })).toHaveAttribute('href', '/w/aaaaaaaaaaaa')
    expect(within(row).getByText(/also in worktree/)).toBeInTheDocument()
    expect(within(row).queryByRole('list', { name: 'Sessions' })).not.toBeInTheDocument()
    // The worktree row carries both sessions.
    const trial = screen.getByRole('link', { name: 'Trial countdown bar' })
    expect(within(trial).getByRole('link', { name: 'Changes · In progress' })).toBeInTheDocument()
    expect(within(trial).getByRole('link', { name: 'Test run · 2 pass 2 fail' })).toBeInTheDocument()
  })

  it('filters with pills kept in the URL: Needs me, Development, Test runs, PR reviews', async () => {
    stubApi(ROUTES)
    renderPage()
    const user = userEvent.setup()
    await screen.findByRole('link', { name: 'Trial countdown bar' })
    expect(screen.getByRole('button', { name: /^All/ })).toHaveAttribute('aria-pressed', 'true')
    await user.click(screen.getByRole('button', { name: /^Needs me/ }))
    expect(screen.getByTestId('location')).toHaveTextContent('/?filter=needs-me')
    // Sent, approved and plain branches wait for nobody.
    expect(rowNames()).toEqual(['Their PR: tighten the grid', 'Trial countdown bar'])
    await user.click(screen.getByRole('button', { name: /^Development/ }))
    expect(screen.getByTestId('location')).toHaveTextContent('/?filter=development')
    expect(rowNames()).toEqual(['qbdvision, main checkout', 'Bulk export of batch records', 'Trial countdown bar'])
    await user.click(screen.getByRole('button', { name: /^Test runs/ }))
    expect(screen.getByTestId('location')).toHaveTextContent('/?filter=tests')
    expect(rowNames()).toEqual(['Spike test run', 'Trial countdown bar'])
    await user.click(screen.getByRole('button', { name: /^PR reviews/ }))
    expect(screen.getByTestId('location')).toHaveTextContent('/?filter=pr-reviews')
    expect(rowNames()).toEqual(['Their PR: tighten the grid'])
    await user.click(screen.getByRole('button', { name: /^All/ }))
    expect(screen.getByTestId('location')).toHaveTextContent(/^\/$/)
  })

  it('reads the filter and the search from the URL', async () => {
    stubApi(ROUTES)
    renderPage('/?filter=tests&q=spike')
    await screen.findByLabelText('Spike test run')
    expect(rowNames()).toEqual(['Spike test run'])
    expect(screen.getByRole('searchbox', { name: 'Search work' })).toHaveValue('spike')
    expect(screen.getByRole('button', { name: /^Test runs/ })).toHaveAttribute('aria-pressed', 'true')
  })

  it('searches by title, ticket, branch and author, and says when nothing matches', async () => {
    stubApi(ROUTES)
    renderPage()
    const user = userEvent.setup()
    await screen.findByRole('link', { name: 'Trial countdown bar' })
    const search = screen.getByRole('searchbox', { name: 'Search work' })
    await user.type(search, 'QI-15410')
    expect(rowNames()).toEqual(['bojana-qi-15410-bulk-export'])
    await user.clear(search)
    await user.type(search, 'hubot')
    expect(rowNames()).toEqual(['Their PR: tighten the grid'])
    await user.clear(search)
    await user.type(search, 'zzz')
    expect(screen.getByText('No work matches your search.')).toBeInTheDocument()
    expect(screen.getByTestId('location')).toHaveTextContent('/?q=zzz')
  })

  it('shows archived sessions with Archived, and unarchives or deletes them from there', async () => {
    let restored = false
    const fetchMock = stubApi({
      ...ROUTES,
      'GET /api/sessions/archived': () => json(200, restored ? [] : [ARCHIVED]),
      [`POST /api/sessions/${ARCHIVED.id}/unarchive`]: () => {
        restored = true
        return json(200, { id: ARCHIVED.id })
      },
    })
    renderPage('/?filter=archived')
    const user = userEvent.setup()
    const card = await screen.findByLabelText(/Archived session QI-15301: Workspace export/)
    expect(screen.getByRole('button', { name: /^Archived/ })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.queryByRole('list', { name: 'Work' })).not.toBeInTheDocument()
    expect(within(card).getByRole('button', { name: /^Delete / })).toBeInTheDocument()
    await user.click(within(card).getByRole('button', { name: /^Restore / }))
    await waitFor(() => expect(calls(fetchMock)).toContain(`POST /api/sessions/${ARCHIVED.id}/unarchive`))
    expect(await screen.findByText('No archived sessions.')).toBeInTheDocument()
  })

  it('reports an unreadable folder', async () => {
    stubApi({ ...ROUTES, 'GET /api/worktrees': () => json(200, list({ errors: [{ folder: '/gone', error: 'not found' }] })) })
    renderPage()
    expect(await screen.findByText("Can't read /gone: not found")).toBeInTheDocument()
  })

  it('shows the load error with a retry', async () => {
    stubApi({ ...ROUTES, 'GET /api/worktrees': () => json(500, { error: 'boom' }) })
    renderPage()
    expect(await screen.findByText(/Couldn't load the work/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Retry' })).toBeInTheDocument()
  })

  it('has two nav items, Work and Inbox, the Inbox with the number of waiting PRs', async () => {
    stubApi({
      ...ROUTES,
      'GET /api/github/assigned': () => json(200, { viewer: 'bojana', fetchedAt: '2026-10-30T10:05:00.000Z', problem: null, other: [], authored: [], assignedToMe: [], teams: [], errors: [] }),
    })
    renderPage()
    await screen.findByRole('link', { name: 'Trial countdown bar' })
    // The nav lives in the app sidebar, with the latest sessions under Work; there is no filter box.
    const nav = screen.getByRole('navigation', { name: 'App' })
    expect(within(nav).queryByRole('searchbox', { name: 'Filter work' })).not.toBeInTheDocument()
    expect(within(nav).getByRole('list', { name: 'Latest work' })).toBeInTheDocument()
    expect(within(nav).getByRole('link', { name: 'Work' })).toHaveAttribute('aria-current', 'page')
    expect(within(nav).getByRole('link', { name: 'Inbox' })).toHaveAttribute('href', '/pr')
  })
})
