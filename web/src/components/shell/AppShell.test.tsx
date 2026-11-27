import type { MainCheckout, WorktreeListResponse } from '@scout/shared'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { assignedPr, assignedResponse } from '@/test/github-fixtures'
import { sessionSummary, testRunSummary, worktreeSummary } from '@/test/fixtures'
import { mockViewportWidth } from '@/test/viewport'
import { stubEventSource } from '@/test/mock-event-source'
import { json, stubApi } from '@/test/worktree-api'
import { ThemeProvider } from '@/theme'
import { AppShell } from './AppShell'
import { useAppShell } from './app-shell-context'

const DEV_ID = '20261026-0900-qi-15472-trial-bar-aaaa'
const RUN_ID = '20261026-0930-qi-15472-run-bbbb'
const TRIAL = worktreeSummary({ id: 'aaaaaaaaaaaa', name: 'trial-bar', sessions: { 'code-review': 1, 'pr-review': 0, 'test-run': 1 }, sessionIds: [DEV_ID, RUN_ID] })
const MAIN: MainCheckout = {
  path: '/Users/bojana/Projects/qbdvision', name: 'qbdvision', branch: 'master', ticket: null, baseRef: 'origin/master', ahead: 0, behind: 0,
  stats: { files: 0, additions: 0, deletions: 0 }, uncommitted: 0, sessionIds: [], defaultBranch: 'master', onDefaultBranch: true,
}
const LIST: WorktreeListResponse = { folders: ['/w'], items: [TRIAL], mainCheckouts: [MAIN], looseCheckouts: [], errors: [] }
const DEV = sessionSummary({ id: DEV_ID, title: 'QI-15472: Trial countdown bar', tickets: [{ key: 'QI-15472', url: null }], status: 'in-progress', progress: { reviewed: 2, total: 8 }, updatedAt: '2026-10-26T10:00:00.000Z' })
const RUN = testRunSummary({ id: RUN_ID, title: 'QI-15472: Trial bar test run', counts: { scenarios: 4, pass: 2, fail: 2, gap: 0, na: 0, blocked: 0, uncertain: 0, planned: 0 }, reviewed: 0, total: 4, updatedAt: '2026-10-26T09:30:00.000Z' })

function renderAt(url: string) {
  stubEventSource()
  stubApi({
    'GET /api/worktrees': () => json(200, LIST),
    'GET /api/sessions': () => json(200, [DEV, RUN]),
    'GET /api/sessions/archived': () => json(200, []),
    'GET /api/github/assigned': () => json(200, assignedResponse({ assignedToMe: [assignedPr()], other: [] })),
  })
  return render(
    <ThemeProvider>
      <MemoryRouter initialEntries={[url]}>
        <Routes>
          <Route element={<AppShell />}>
            <Route path="/" element={<main>Work page</main>} />
            <Route path="/pr" element={<main>Inbox page<MenuProbe /></main>} />
            <Route path="/s/:id/*" element={<main>Session page</main>} />
            <Route path="/t/:id/*" element={<main>Run page</main>} />
          </Route>
        </Routes>
      </MemoryRouter>
    </ThemeProvider>,
  )
}

/** Stands in for the bar button of a page. */
function MenuProbe() {
  const shell = useAppShell()
  return <button type="button" onClick={shell?.sidebar.openDrawer}>Open app menu</button>
}

const sidebar = () => screen.getByRole('navigation', { name: 'App' })

describe('AppShell', () => {
  beforeEach(() => {
    window.localStorage.clear()
    mockViewportWidth(1440)
  })
  afterEach(() => {
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  it('has the nav with Work and the Inbox badge, and the utilities at the bottom', async () => {
    renderAt('/pr')
    expect(await within(sidebar()).findByRole('link', { name: 'Inbox, 1 waiting' })).toHaveAttribute('aria-current', 'page')
    expect(within(sidebar()).getAllByRole('link', { name: 'Work' })[0]).toHaveAttribute('href', '/')
    for (const name of ['Skills', 'Keyboard shortcuts', 'Settings']) expect(within(sidebar()).getByRole('button', { name })).toBeInTheDocument()
    expect(within(sidebar()).getByRole('button', { name: /^Theme:/ })).toBeInTheDocument()
    expect(screen.getByRole('main')).toHaveTextContent('Inbox page')
  })

  it('nests the latest work under Work and the Inbox PRs under Inbox, with no filter box', async () => {
    renderAt('/pr')
    const work = await within(sidebar()).findByRole('list', { name: 'Latest work' })
    const rows = within(work).getAllByRole('link')
    expect(rows.map((row) => row.textContent)).toEqual(['Changes · In progressTrial countdown barDevelopment · QI-15472', 'Test run · 2 pass 2 failQI-15472: Trial bar test runTest run'])
    expect(rows[0]).toHaveAttribute('href', `/s/${DEV_ID}`)
    // A test run of a development session opens inside its Evidence tab, as the Work chips do.
    expect(rows[1]).toHaveAttribute('href', `/s/${DEV_ID}/evidence?run=${RUN_ID}`)
    const prs = await within(sidebar()).findByRole('list', { name: 'Latest PRs' })
    expect(within(prs).getByText('#12 - Fix the trial bar')).toBeInTheDocument()
    expect(within(prs).getByText('octocat')).toBeInTheDocument()
    expect(within(sidebar()).queryByRole('searchbox', { name: 'Filter work' })).not.toBeInTheDocument()
  })

  it('shows five sessions and five more per View more, then hides the button', async () => {
    const user = userEvent.setup()
    const many = Array.from({ length: 12 }, (_, index) => sessionSummary({ id: `20261026-09${String(index).padStart(2, '0')}-s${index}-aaaa`, title: `Session ${index}`, updatedAt: `2026-10-26T10:${String(index).padStart(2, '0')}:00.000Z` }))
    stubEventSource()
    stubApi({
      'GET /api/worktrees': () => json(200, LIST),
      'GET /api/sessions': () => json(200, many),
      'GET /api/sessions/archived': () => json(200, []),
      'GET /api/github/assigned': () => json(200, assignedResponse()),
    })
    render(
      <ThemeProvider>
        <MemoryRouter initialEntries={['/pr']}>
          <Routes>
            <Route element={<AppShell />}>
              <Route path="/pr" element={<main>Inbox page</main>} />
            </Route>
          </Routes>
        </MemoryRouter>
      </ThemeProvider>,
    )
    const list = await within(sidebar()).findByRole('list', { name: 'Latest work' })
    expect(within(list).getAllByRole('link')).toHaveLength(5)
    expect(within(list).getAllByRole('link')[0]).toHaveTextContent('Session 11')
    await user.click(within(sidebar()).getByRole('button', { name: 'View more' }))
    expect(within(list).getAllByRole('link')).toHaveLength(10)
    await user.click(within(sidebar()).getByRole('button', { name: 'View more' }))
    expect(within(list).getAllByRole('link')).toHaveLength(12)
    expect(within(sidebar()).queryByRole('button', { name: 'View more' })).not.toBeInTheDocument()
  })

  it('folds each list with its chevron and remembers it', async () => {
    const user = userEvent.setup()
    const view = renderAt('/pr')
    await within(sidebar()).findByRole('list', { name: 'Latest work' })
    await user.click(within(sidebar()).getByRole('button', { name: 'Fold Work list' }))
    expect(within(sidebar()).queryByRole('list', { name: 'Latest work' })).not.toBeInTheDocument()
    expect(within(sidebar()).getByRole('list', { name: 'Latest PRs' })).toBeInTheDocument()
    expect(window.localStorage.getItem('scout:nav-fold:work')).toBe('closed')
    view.unmount()
    renderAt('/pr')
    expect(within(sidebar()).getByRole('button', { name: 'Unfold Work list' })).toHaveAttribute('aria-expanded', 'false')
  })

  it('has no app sidebar in a session or a test run, at any width', async () => {
    mockViewportWidth(1440)
    const run = renderAt(`/t/${RUN_ID}/review`)
    expect(screen.getByRole('main')).toHaveTextContent('Run page')
    expect(screen.queryByRole('navigation', { name: 'App' })).not.toBeInTheDocument()
    run.unmount()
    mockViewportWidth(800)
    renderAt(`/s/${DEV_ID}/files`)
    expect(screen.queryByRole('navigation', { name: 'App' })).not.toBeInTheDocument()
  })

  it('starts open on the list pages, remembers the choice, and the edge handle and W toggle it', async () => {
    const user = userEvent.setup()
    const view = renderAt('/pr')
    expect(sidebar()).toHaveAttribute('data-view', 'full')
    // The round handle sits on the sidebar's border, outside the nav.
    expect(within(sidebar()).queryByRole('button', { name: 'Collapse app sidebar' })).not.toBeInTheDocument()
    const handle = screen.getByRole('button', { name: 'Collapse app sidebar' })
    expect(handle).toHaveAttribute('aria-expanded', 'true')
    expect(handle).toHaveAttribute('aria-controls', 'app-sidebar')
    await user.click(handle)
    expect(sidebar()).toHaveAttribute('data-view', 'strip')
    expect(window.localStorage.getItem('scout:app-sidebar:home')).toBe('closed')
    expect(within(sidebar()).getAllByRole('link', { name: 'Work' }).length).toBeGreaterThan(0)
    // The strip has the two icons only: no lists.
    expect(within(sidebar()).queryByRole('list', { name: 'Latest work' })).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Expand app sidebar' }))
    expect(sidebar()).toHaveAttribute('data-view', 'full')
    await user.keyboard('w')
    expect(sidebar()).toHaveAttribute('data-view', 'strip')
    view.unmount()

    renderAt('/pr')
    expect(sidebar()).toHaveAttribute('data-view', 'strip')
  })

  it('reserves a closed Agent dock: E opens it with the placeholder and, off a session, the feedback hint', async () => {
    const user = userEvent.setup()
    renderAt('/pr')
    expect(screen.queryByRole('complementary', { name: 'Agent' })).not.toBeInTheDocument()
    await user.keyboard('e')
    const dock = screen.getByRole('complementary', { name: 'Agent' })
    expect(within(dock).getByText('Run Claude Code or Codex here once Scout is a desktop app.')).toBeInTheDocument()
    expect(within(dock).getByRole('region', { name: 'Feedback tray' })).toHaveTextContent('Open a session to see its feedback.')
    expect(window.localStorage.getItem('scout:dock')).toBe('open')
    await user.click(within(dock).getByRole('button', { name: 'Close Agent dock' }))
    expect(screen.queryByRole('complementary', { name: 'Agent' })).not.toBeInTheDocument()
  })

  it('starts as the strip below 1280px and is a drawer below 1024px', async () => {
    const user = userEvent.setup()
    mockViewportWidth(1100)
    const view = renderAt('/pr')
    expect(sidebar()).toHaveAttribute('data-view', 'strip')
    expect(window.localStorage.getItem('scout:app-sidebar:home')).toBeNull()
    view.unmount()

    mockViewportWidth(800)
    renderAt('/pr')
    expect(screen.queryByRole('navigation', { name: 'App' })).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Open app menu' }))
    expect(within(sidebar()).getAllByRole('link', { name: 'Work' }).length).toBeGreaterThan(0)
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('navigation', { name: 'App' })).not.toBeInTheDocument()
  })

  it('opens Skills from the sidebar', async () => {
    const user = userEvent.setup()
    renderAt('/pr')
    await user.click(within(sidebar()).getByRole('button', { name: 'Skills' }))
    await waitFor(() => expect(screen.getByRole('dialog')).toBeInTheDocument())
  })
})
