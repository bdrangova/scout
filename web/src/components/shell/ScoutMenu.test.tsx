import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { assignedPr, assignedResponse } from '@/test/github-fixtures'
import { sessionSummary, testRunSummary, worktreeSummary } from '@/test/fixtures'
import { stubEventSource } from '@/test/mock-event-source'
import { json, stubApi } from '@/test/worktree-api'
import { ThemeProvider } from '@/theme'
import { ScoutMenu } from './ScoutMenu'

const DEV_ID = '20261026-0900-qi-15472-trial-bar-aaaa'
const RUN_ID = '20261026-0930-qi-15472-run-bbbb'
const DEV = sessionSummary({ id: DEV_ID, title: 'Trial countdown bar', updatedAt: '2026-10-26T10:00:00.000Z' })
const RUN = testRunSummary({ id: RUN_ID, title: 'Trial bar test run', updatedAt: '2026-10-26T09:30:00.000Z' })
const REVIEW_ID = '20261026-1000-their-pr-cccc'
const REVIEW = sessionSummary({ id: REVIEW_ID, kind: 'pr-review', title: 'Their PR', updatedAt: '2026-10-26T11:00:00.000Z' })

function renderAt(url: string) {
  stubEventSource()
  stubApi({
    'GET /api/worktrees': () => json(200, { folders: [], items: [worktreeSummary({ id: 'aaaaaaaaaaaa', name: 'trial-bar', sessionIds: [DEV_ID, RUN_ID] })], mainCheckouts: [], looseCheckouts: [], errors: [] }),
    'GET /api/sessions': () => json(200, [DEV, RUN, REVIEW]),
    'GET /api/sessions/archived': () => json(200, []),
    'GET /api/github/assigned': () => json(200, assignedResponse({ assignedToMe: [assignedPr({ session: { id: REVIEW_ID, state: 'live' } })] })),
  })
  return render(
    <ThemeProvider>
      <MemoryRouter initialEntries={[url]}>
        <ScoutMenu />
        <Routes>
          <Route path="/" element={<main>Work page</main>} />
          <Route path="/s/:id/*" element={<main>Session page</main>} />
        </Routes>
      </MemoryRouter>
    </ThemeProvider>,
  )
}

describe('ScoutMenu', () => {
  beforeEach(() => window.localStorage.clear())
  afterEach(() => {
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  it('opens Work and Inbox with their lists, then the utilities; the open session is marked in its group', async () => {
    const user = userEvent.setup()
    renderAt(`/s/${DEV_ID}/files`)
    await user.click(screen.getByRole('button', { name: 'Scout menu' }))
    const menu = await screen.findByRole('navigation', { name: 'Scout' })
    expect(within(menu).getByRole('link', { name: /^Work/ })).toHaveAttribute('href', '/')
    expect(await within(menu).findByRole('link', { name: 'Inbox, 1 waiting' })).toHaveAttribute('href', '/pr')
    const work = await within(menu).findByRole('list', { name: 'Latest work' })
    // Development sessions and test runs only, never a PR review.
    expect(within(work).getAllByRole('link').map((link) => link.getAttribute('href'))).toEqual([`/s/${DEV_ID}`, `/s/${DEV_ID}/evidence?run=${RUN_ID}`])
    expect(within(work).getByRole('link', { name: /Trial countdown bar/ })).toHaveAttribute('aria-current', 'page')
    const prs = await within(menu).findByRole('list', { name: 'Latest PRs' })
    expect(within(prs).getAllByRole('link')).toHaveLength(1)
    // The utilities live at the bottom of the session rail, not here.
    for (const name of ['Skills', 'Keyboard shortcuts', 'Settings']) expect(screen.queryByRole('button', { name })).not.toBeInTheDocument()
  })

  it('marks a PR review in the Inbox group', async () => {
    const user = userEvent.setup()
    renderAt(`/s/${REVIEW_ID}/changes`)
    await user.click(screen.getByRole('button', { name: 'Scout menu' }))
    const prs = await screen.findByRole('list', { name: 'Latest PRs' })
    expect(within(prs).getByRole('link')).toHaveAttribute('aria-current', 'page')
    expect(screen.getByRole('list', { name: 'Latest work' })).not.toContainElement(within(prs).getByRole('link'))
  })

  it('W toggles it, and following a link closes it', async () => {
    const user = userEvent.setup()
    renderAt('/')
    await user.keyboard('w')
    const work = await screen.findByRole('list', { name: 'Latest work' })
    await user.keyboard('w')
    await waitFor(() => expect(screen.queryByRole('navigation', { name: 'Scout' })).not.toBeInTheDocument())
    await user.click(screen.getByRole('button', { name: 'Scout menu' }))
    await user.click(within(await screen.findByRole('list', { name: 'Latest work' })).getAllByRole('link')[0]!)
    expect(screen.getByRole('main')).toHaveTextContent('Session page')
    await waitFor(() => expect(screen.queryByRole('navigation', { name: 'Scout' })).not.toBeInTheDocument())
    expect(work).toBeDefined()
  })
})
