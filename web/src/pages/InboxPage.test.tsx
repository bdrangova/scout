import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { LocalPrReview } from '@scout/shared'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router'
import { toast } from 'sonner'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { assignedPr, assignedResponse, LIVE_ID, PENDING_ID } from '@/test/github-fixtures'
import { MockEventSource, stubEventSource } from '@/test/mock-event-source'
import { calls, json, stubApi } from '@/test/worktree-api'
import { ThemeProvider } from '@/theme'
import { InboxPage } from './InboxPage'

vi.mock('sonner', async () => (await import('@/test/mock-sonner')).sonnerModuleMock())

function Probe() {
  const location = useLocation()
  return <p data-testid="location">{location.pathname + location.search}</p>
}

function renderPage() {
  stubEventSource()
  return render(
    <ThemeProvider>
      <MemoryRouter initialEntries={['/pr']}>
        <Probe />
        <Routes>
          <Route path="/" element={<p>Work route</p>} />
          <Route path="/pr" element={<InboxPage />} />
          <Route path="/pr/p/:id" element={<p>Placeholder route</p>} />
          <Route path="/s/:id" element={<p>Session route</p>} />
        </Routes>
      </MemoryRouter>
    </ThemeProvider>,
  )
}

const ASSIGNED = 'GET /api/github/assigned'
const URL_13 = 'https://github.com/acme/app/pull/13'
const NO_CONTENT = () => new Response(null, { status: 204 })

function pending(overrides: Partial<LocalPrReview> = {}): LocalPrReview {
  return { session: { id: PENDING_ID, state: 'pending' }, title: 'Rename the sidebar', pr: { url: URL_13, repo: 'acme/app', number: 13 }, status: 'pending', updatedAt: '2026-10-30T09:00:00.000Z', ...overrides }
}

/** The request body of the first call with this method and path. */
function bodyOf(fetchMock: ReturnType<typeof stubApi>, method: string, path: string): unknown {
  const call = fetchMock.mock.calls.find(([input, init]) => String(input) === path && init?.method === method)
  return JSON.parse(String(call?.[1]?.body))
}

afterEach(() => {
  vi.unstubAllGlobals()
  vi.clearAllMocks()
  window.localStorage.clear()
})

describe('Inbox: what waits for you', () => {
  it('lists only other people\'s PRs nobody has started: Assigned, then the teams, then Other; your own PRs and started reviews are not here', async () => {
    stubApi({
      [ASSIGNED]: () =>
        json(200, assignedResponse({
          authored: [assignedPr({ url: 'https://github.com/acme/app/pull/90', number: 90, title: 'My own PR', author: 'bojana' })],
          assignedToMe: [
            assignedPr(),
            assignedPr({ url: URL_13, number: 13, title: 'Already reviewing', session: { id: LIVE_ID, state: 'live' }, status: 'in-progress' }),
            assignedPr({ url: 'https://github.com/acme/app/pull/14', number: 14, title: 'Ignored one', status: 'ignored' }),
            assignedPr({ url: 'https://github.com/acme/app/pull/15', number: 15, title: 'Approved one', status: 'approved' }),
          ],
          teams: [{ id: 'backend', name: 'Backend', prs: [assignedPr({ url: 'https://github.com/acme/app/pull/16', number: 16, title: 'Team PR', author: 'hubot' })] }],
          other: [pending()],
        })),
    })
    renderPage()
    expect(await screen.findByRole('heading', { level: 1, name: 'Inbox' })).toBeInTheDocument()
    await screen.findByText('Fix the trial bar')
    expect(screen.getAllByRole('region').map((region) => region.getAttribute('aria-label'))).toEqual(['Assigned to me', 'Backend', 'Other'])
    for (const gone of ['My own PR', 'Already reviewing', 'Ignored one', 'Approved one']) expect(screen.queryByText(gone)).not.toBeInTheDocument()
    expect(screen.queryByRole('region', { name: 'My PRs' })).not.toBeInTheDocument()
    expect(within(screen.getByRole('region', { name: 'Backend' })).getByText('Team PR')).toBeInTheDocument()
    expect(within(screen.getByRole('region', { name: 'Other' })).getByText('Rename the sidebar')).toBeInTheDocument()
    // No Open | Closed switch any more.
    expect(screen.queryByRole('button', { name: 'Closed' })).not.toBeInTheDocument()
  })

  it('collapses a section with nothing in it to a one-line header: no list, no empty box, no caret', async () => {
    stubApi({ [ASSIGNED]: () => json(200, assignedResponse({ assignedToMe: [assignedPr()], teams: [{ id: 'backend', name: 'Backend', prs: [] }] })) })
    renderPage()
    const empty = await screen.findByRole('region', { name: 'Backend' })
    expect(within(empty).getByRole('heading', { name: 'Backend' })).toHaveTextContent('0')
    expect(within(empty).queryByRole('button')).not.toBeInTheDocument()
    expect(within(empty).queryByRole('list')).not.toBeInTheDocument()
    expect(empty).not.toHaveTextContent('Nothing')
    expect(within(screen.getByRole('region', { name: 'Other' })).queryByRole('list')).not.toBeInTheDocument()
  })

  it('shows author, size and, in team sections only, who is assigned and who reviewed', async () => {
    const mine = assignedPr()
    const draft = assignedPr({ url: URL_13, number: 13, title: 'Draft idea', isDraft: true, author: 'hubot', requested: { users: [], teams: ['acme/backend'] } })
    stubApi({ [ASSIGNED]: () => json(200, assignedResponse({ assignedToMe: [mine], teams: [{ id: 'backend', name: 'Backend', prs: [draft] }] })) })
    renderPage()
    const me = await screen.findByRole('region', { name: 'Assigned to me' })
    const link = within(me).getByRole('link', { name: 'Fix the trial bar' })
    expect(link).toHaveAttribute('href', mine.url)
    expect(link).toHaveAttribute('target', '_blank')
    expect(me).toHaveTextContent('octocat')
    expect(me).toHaveTextContent('+120')
    expect(within(me).queryByLabelText('Assigned')).not.toBeInTheDocument()
    const backend = screen.getByRole('region', { name: 'Backend' })
    expect(within(backend).getByText('Draft')).toBeInTheDocument()
    expect(within(backend).getByLabelText('Assigned')).toHaveTextContent('backend')
  })

  it('searches every section, Other included', async () => {
    const other = assignedPr({ url: 'https://github.com/acme/app/pull/40', number: 40, title: 'Rename the grid', author: 'hubot' })
    stubApi({ [ASSIGNED]: () => json(200, assignedResponse({ other: [pending()], assignedToMe: [assignedPr()], teams: [{ id: 'web', name: 'Web', prs: [other] }] })) })
    const user = userEvent.setup()
    renderPage()
    await screen.findByText('Rename the grid')
    const search = screen.getByRole('searchbox', { name: 'Search PRs' })
    await user.type(search, 'rename')
    expect(screen.getByText('Rename the grid')).toBeInTheDocument()
    expect(screen.getByText('Rename the sidebar')).toBeInTheDocument()
    expect(screen.queryByText('Fix the trial bar')).not.toBeInTheDocument()
    await user.clear(search)
    await user.type(search, '#13')
    expect(screen.getByText('Rename the sidebar')).toBeInTheDocument()
    expect(screen.queryByText('Rename the grid')).not.toBeInTheDocument()
    await user.clear(search)
    await user.type(search, 'zzz')
    // Nothing matches: every section is its one-line header.
    expect(screen.queryByRole('list')).not.toBeInTheDocument()
  })

  it('collapses a section from its caret and expands it again', async () => {
    stubApi({ [ASSIGNED]: () => json(200, assignedResponse({ assignedToMe: [assignedPr()] })) })
    const user = userEvent.setup()
    renderPage()
    const me = await screen.findByRole('region', { name: 'Assigned to me' })
    const caret = within(me).getByRole('button', { name: /Assigned to me/ })
    expect(caret).toHaveAttribute('aria-expanded', 'true')
    await user.click(caret)
    expect(caret).toHaveAttribute('aria-expanded', 'false')
    expect(within(me).queryByText('Fix the trial bar')).not.toBeInTheDocument()
    await user.click(caret)
    expect(within(me).getByText('Fix the trial bar')).toBeInTheDocument()
  })
})

describe('Inbox: starting a review', () => {
  it('starts from the button: creates the placeholder, copies the command and opens its page', async () => {
    const pr = assignedPr()
    const fetchMock = stubApi({
      [ASSIGNED]: () => json(200, assignedResponse({ assignedToMe: [pr] })),
      'POST /api/pr-pending': () => json(200, { id: PENDING_ID, state: 'pending' }),
    })
    const user = userEvent.setup()
    renderPage()
    await user.click(await screen.findByRole('button', { name: 'Start review of Fix the trial bar' }))
    expect(await screen.findByText('Placeholder route')).toBeInTheDocument()
    expect(bodyOf(fetchMock, 'POST', '/api/pr-pending')).toEqual({ url: pr.url })
    expect(screen.getByTestId('location')).toHaveTextContent(`/pr/p/${PENDING_ID}`)
    expect(await navigator.clipboard.readText()).toBe(`/scout-pr-review ${pr.url}`)
  })

  it('starts the same way from the row', async () => {
    const fetchMock = stubApi({
      [ASSIGNED]: () => json(200, assignedResponse({ assignedToMe: [assignedPr()] })),
      'POST /api/pr-pending': () => json(200, { id: PENDING_ID, state: 'pending' }),
    })
    const user = userEvent.setup()
    renderPage()
    await user.click(await screen.findByRole('link', { name: 'Start a review of Fix the trial bar' }))
    expect(await screen.findByText('Placeholder route')).toBeInTheDocument()
    expect(calls(fetchMock)).toContain('POST /api/pr-pending')
  })

  it('goes to the live session when starting finds one already', async () => {
    stubApi({
      [ASSIGNED]: () => json(200, assignedResponse({ assignedToMe: [assignedPr()] })),
      'POST /api/pr-pending': () => json(200, { id: LIVE_ID, state: 'live' }),
    })
    const user = userEvent.setup()
    renderPage()
    await user.click(await screen.findByRole('button', { name: 'Start review of Fix the trial bar' }))
    expect(await screen.findByText('Session route')).toBeInTheDocument()
  })

  it('opens the existing placeholder page without creating another', async () => {
    const fetchMock = stubApi({ [ASSIGNED]: () => json(200, assignedResponse({ assignedToMe: [assignedPr({ session: { id: PENDING_ID, state: 'pending' } })] })) })
    const user = userEvent.setup()
    renderPage()
    const row = await screen.findByRole('link', { name: 'Start a review of Fix the trial bar' })
    expect(row).toHaveTextContent('Not started')
    await user.click(within(row).getByRole('button', { name: 'Start review of Fix the trial bar' }))
    expect(await screen.findByText('Placeholder route')).toBeInTheDocument()
    expect(calls(fetchMock)).not.toContain('POST /api/pr-pending')
  })

  it('opens the GitHub title link without starting a review', async () => {
    const fetchMock = stubApi({ [ASSIGNED]: () => json(200, assignedResponse({ assignedToMe: [assignedPr()] })) })
    const user = userEvent.setup()
    renderPage()
    await user.click(await screen.findByRole('link', { name: 'Fix the trial bar' }))
    expect(calls(fetchMock)).not.toContain('POST /api/pr-pending')
  })
})

describe('Inbox: row actions', () => {
  it('ignores a PR, reloads the list and offers Undo', async () => {
    const pr = assignedPr()
    let ignored = false
    const fetchMock = stubApi({
      [ASSIGNED]: () => json(200, assignedResponse({ assignedToMe: [{ ...pr, status: ignored ? 'ignored' : 'pending' }] })),
      'PUT /api/github/ignored': () => {
        ignored = true
        return NO_CONTENT()
      },
      'POST /api/github/reopen': () => {
        ignored = false
        return NO_CONTENT()
      },
    })
    const user = userEvent.setup()
    renderPage()
    const me = await screen.findByRole('region', { name: 'Assigned to me' })
    await user.click(await within(me).findByRole('button', { name: 'Ignore Fix the trial bar' }))
    await waitFor(() => expect(screen.queryByText('Fix the trial bar')).not.toBeInTheDocument())
    expect(bodyOf(fetchMock, 'PUT', '/api/github/ignored')).toEqual({ url: pr.url })
    // The click did not also start a review.
    expect(calls(fetchMock)).not.toContain('POST /api/pr-pending')
    const toastCall = vi.mocked(toast).mock.calls.at(-1)
    expect(toastCall?.[0]).toBe('PR ignored')
    const action = toastCall?.[1]?.action
    if (typeof action !== 'object' || action === null || !('onClick' in action)) throw new Error('no Undo action')
    action.onClick({} as never)
    await waitFor(() => expect(bodyOf(fetchMock, 'POST', '/api/github/reopen')).toEqual({ url: pr.url }))
    await waitFor(() => expect(screen.getByText('Fix the trial bar')).toBeInTheDocument())
  })

  it('opens a waiting local review from its Start review button and removes a placeholder', async () => {
    let gone = false
    const fetchMock = stubApi({
      [ASSIGNED]: () => json(200, assignedResponse({ other: gone ? [] : [pending({ pr: null })] })),
      [`DELETE /api/pr-pending/${PENDING_ID}`]: () => {
        gone = true
        return NO_CONTENT()
      },
    })
    const user = userEvent.setup()
    renderPage()
    const other = await screen.findByRole('region', { name: 'Other' })
    const row = within(other).getByRole('link', { name: 'Start a review of Rename the sidebar' })
    expect(row).toHaveTextContent('Local')
    await user.click(within(row).getByRole('button', { name: 'Remove Rename the sidebar' }))
    await waitFor(() => expect(calls(fetchMock)).toContain(`DELETE /api/pr-pending/${PENDING_ID}`))
    await waitFor(() => expect(screen.queryByText('Rename the sidebar')).not.toBeInTheDocument())
  })

  it('opens the placeholder page from the Start review button of a local review', async () => {
    stubApi({ [ASSIGNED]: () => json(200, assignedResponse({ other: [pending()] })) })
    const user = userEvent.setup()
    renderPage()
    await user.click(await screen.findByRole('button', { name: 'Start review of Rename the sidebar' }))
    expect(await screen.findByText('Placeholder route')).toBeInTheDocument()
    expect(screen.getByTestId('location')).toHaveTextContent(`/pr/p/${PENDING_ID}`)
  })

  it('reloads when a session is added or a placeholder changes', async () => {
    const fetchMock = stubApi({ [ASSIGNED]: () => json(200, assignedResponse()) })
    renderPage()
    await screen.findByRole('region', { name: 'Other' })
    MockEventSource.latest('/api/events')?.emit('message', { type: 'pr-pending.updated' })
    await waitFor(() => expect(calls(fetchMock).filter((call) => call === ASSIGNED).length).toBeGreaterThanOrEqual(2))
  })
})

describe('Inbox: problems, errors and refresh', () => {
  it.each([
    ['gh-missing', /Install the GitHub CLI/],
    ['not-authenticated', /Sign in to GitHub/],
  ] as const)('says the %s problem in one slim line', async (problem, text) => {
    stubApi({ [ASSIGNED]: () => json(200, assignedResponse({ problem })) })
    renderPage()
    const line = await screen.findByText(text)
    expect(line.closest('p')).toHaveAttribute('role', 'status')
    if (problem === 'not-authenticated') expect(screen.getByText('gh auth login')).toBeInTheDocument()
    expect(screen.queryByRole('region', { name: 'Assigned to me' })).not.toBeInTheDocument()
  })

  it('opens Settings at the GitHub section when no repositories are followed', async () => {
    stubApi({
      [ASSIGNED]: () => json(200, assignedResponse({ problem: 'no-repos' })),
      'GET /api/settings': () => json(200, { worktreeFolders: [], github: { repos: [], teams: [] } }),
    })
    const user = userEvent.setup()
    renderPage()
    expect(await screen.findByText(/No repositories followed yet/)).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Add repositories' }))
    const dialog = await screen.findByRole('dialog', { name: 'Settings' })
    expect(await within(dialog).findByRole('region', { name: 'Followed repositories' })).toBeInTheDocument()
  })

  it('reports repositories that failed as one slim line, the sections still showing', async () => {
    stubApi({ [ASSIGNED]: () => json(200, assignedResponse({ assignedToMe: [assignedPr()], errors: [{ repo: 'acme/gone', error: 'Not Found' }, { repo: 'acme/also-gone', error: 'Not Found' }] })) })
    renderPage()
    expect(await screen.findByText("Couldn't load acme/gone, acme/also-gone.")).toBeInTheDocument()
    expect(screen.getByRole('region', { name: 'Assigned to me' })).toBeInTheDocument()
  })

  it('refreshes past the cache and refetches when the window regains focus', async () => {
    const fetchMock = stubApi({ [ASSIGNED]: () => json(200, assignedResponse()), 'GET /api/github/assigned?refresh=1': () => json(200, assignedResponse()) })
    const user = userEvent.setup()
    renderPage()
    await screen.findByText(/Fetched/)
    await user.click(screen.getByRole('button', { name: 'Refresh PRs' }))
    await waitFor(() => expect(calls(fetchMock)).toContain('GET /api/github/assigned?refresh=1'))
    window.dispatchEvent(new Event('focus'))
    await waitFor(() => expect(calls(fetchMock).filter((call) => call === ASSIGNED).length).toBeGreaterThanOrEqual(2))
  })
})
