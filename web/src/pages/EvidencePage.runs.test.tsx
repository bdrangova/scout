import type { TestRunDetail } from '@scout/shared'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MotionGlobalConfig } from 'motion/react'
import { StrictMode } from 'react'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router'
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { SessionShell } from '@/components/layout/SessionShell'
import { ShellConfigProvider } from '@/components/layout/ShellConfigProvider'
import { SessionContext } from '@/lib/session-context'
import { LinkedRunsContext } from '@/state/linked-runs-context'
import { ReviewProvider } from '@/state/ReviewProvider'
import { reviewResponseFixture, SESSION_ID, sessionDetailFixture, testRunDetailFixture, testRunSummary } from '@/test/fixtures'
import { mockReviewApi, urlOf } from '@/test/mock-api'
import { stubEventSource } from '@/test/mock-event-source'
import { stubRunResources } from '@/test/run-fetch'
import { ThemeProvider } from '@/theme/ThemeProvider'
import { EvidencePage } from './EvidencePage'

vi.mock('sonner', async () => (await import('@/test/mock-sonner')).sonnerModuleMock())
vi.mock('@streamdown/mermaid', () => ({
  mermaid: { name: 'mermaid', type: 'diagram', language: 'mermaid', getMermaid: () => ({ initialize() {}, render: async () => ({ svg: '' }) }) },
}))
vi.mock('media-chrome/react', () => {
  const passthrough = ({ children }: { children?: React.ReactNode }) => <div>{children}</div>
  return { MediaController: passthrough, MediaControlBar: passthrough, MediaPlayButton: passthrough, MediaTimeRange: passthrough, MediaTimeDisplay: passthrough, MediaMuteButton: passthrough, MediaFullscreenButton: passthrough }
})

const RUN_ID = '20261026-0930-qi-15472-run-bbbb'
const OLD_RUN_ID = '20261025-0930-qi-15472-run-aaaa'
const RUN = testRunSummary({ id: RUN_ID, title: 'Trial bar, test run', mode: 'fix', counts: { scenarios: 3, pass: 2, fail: 1, gap: 0, na: 0, blocked: 0, uncertain: 0, planned: 0 } })
const OLD_RUN = testRunSummary({ id: OLD_RUN_ID, title: 'Trial bar, first pass', status: 'approved', counts: { scenarios: 3, pass: 3, fail: 0, gap: 0, na: 0, blocked: 0, uncertain: 0, planned: 0 } })
const RUN_DETAIL: TestRunDetail = { ...testRunDetailFixture, manifest: { ...testRunDetailFixture.manifest, id: RUN_ID, title: RUN.title } }

function Where() {
  const { pathname, search } = useLocation()
  return <output data-testid="where">{pathname + search}</output>
}

/** A development session in the real shell with `runs` linked to it; the run's own detail and review answer under its id. */
function renderWorkspace(path: string, runs = [RUN, OLD_RUN], evidence = sessionDetailFixture.evidence) {
  const api = mockReviewApi(reviewResponseFixture())
  stubRunResources()
  const inner = globalThis.fetch
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => (urlOf(input).endsWith(`/api/sessions/${RUN_ID}`) ? Response.json(RUN_DETAIL) : inner(input, init))),
  )
  const detail = { ...sessionDetailFixture, evidence }
  render(
    <StrictMode>
      <ThemeProvider defaultTheme="light">
        <MemoryRouter initialEntries={[path]}>
          <Routes>
            <Route
              path="/s/:id"
              element={
                <SessionContext.Provider value={{ sessionId: SESSION_ID, detail, reload: () => {} }}>
                  <ShellConfigProvider kind="code-review">
                    <ReviewProvider>
                      <LinkedRunsContext.Provider value={{ runs, reload: () => {} }}>
                        <SessionShell />
                      </LinkedRunsContext.Provider>
                    </ReviewProvider>
                  </ShellConfigProvider>
                </SessionContext.Provider>
              }
            >
              <Route path="evidence" element={<EvidencePage />} />
              <Route path="evidence/*" element={<EvidencePage />} />
            </Route>
          </Routes>
          <Where />
        </MemoryRouter>
      </ThemeProvider>
    </StrictMode>,
  )
  return api
}

const BASE = `/s/${SESSION_ID}/evidence`
const rail = () => screen.findByRole('complementary', { name: 'Session panel' })
const puts = (api: ReturnType<typeof mockReviewApi>, id: string) => api.fetchMock.mock.calls.filter(([input, init]) => init?.method === 'PUT' && urlOf(input).includes(`/sessions/${id}/review`))

describe('Evidence tab with linked test runs', () => {
  beforeAll(() => {
    MotionGlobalConfig.skipAnimations = true
    Element.prototype.scrollIntoView = vi.fn()
  })
  beforeEach(() => {
    stubEventSource()
  })
  afterAll(() => {
    vi.unstubAllGlobals()
  })

  it('lists Captures and Test runs in the rail: each run with its result, mode and status', async () => {
    renderWorkspace(`${BASE}/trial-bar.png`)
    const sidebar = await rail()
    expect(await within(sidebar).findByRole('heading', { name: 'Captures' })).toBeInTheDocument()
    expect(within(sidebar).getByRole('list', { name: 'Evidence items' })).toBeInTheDocument()
    const runs = within(sidebar).getByRole('list', { name: 'Linked test runs' })
    const row = within(runs).getByRole('button', { name: 'Trial bar, test run, 2 pass · 1 fail, Fix, Awaiting review' })
    expect(row).toHaveTextContent('2 pass · 1 fail')
    expect(row).toHaveTextContent('Fix')
    expect(within(runs).getByRole('button', { name: /^Trial bar, first pass, 3 pass, Approved/ })).toBeInTheDocument()
  })

  it('shows the picked run inside the tab, with its scenarios in the rail and the run actions in the toolbar', async () => {
    renderWorkspace(`${BASE}/trial-bar.png`)
    const user = userEvent.setup()
    await user.click(await within(await rail()).findByRole('button', { name: /^Trial bar, test run/ }))
    await waitFor(() => expect(screen.getByTestId('where')).toHaveTextContent(`${BASE}?run=${RUN_ID}&scenario=s1-pass`))
    const toolbar = await screen.findByRole('toolbar', { name: 'Scenarios' })
    expect(within(toolbar).getByRole('link', { name: 'Open run' })).toHaveAttribute('href', `/t/${RUN_ID}`)
    expect(within(toolbar).getByRole('button', { name: 'Run details' })).toBeInTheDocument()
    expect(within(await rail()).getByRole('navigation', { name: 'Scenarios' })).toBeInTheDocument()
    expect(await screen.findByRole('article', { name: 'Happy path' })).toBeInTheDocument()
    // The workspace's own bar and tabs stay.
    expect(screen.getByRole('navigation', { name: 'Sections' })).toBeInTheDocument()
  })

  it('opens the run on its own Send sheet and Run details sheet, not the workspace\'s', async () => {
    renderWorkspace(`${BASE}?run=${RUN_ID}&scenario=s1-pass`)
    const user = userEvent.setup()
    await user.click(await screen.findByRole('button', { name: 'Send test review' }))
    expect(screen.getByTestId('where')).toHaveTextContent('run-send=1')
    expect(screen.getByTestId('where')).not.toHaveTextContent(/[?&]send=1/)
    expect(await screen.findByRole('dialog', { name: 'Send review' })).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Run details' }))
    expect(await screen.findByRole('dialog', { name: 'Run details' })).toBeInTheDocument()
    expect(screen.queryByRole('dialog', { name: 'Send review' })).not.toBeInTheDocument()
  })

  it('saves a verdict given inside the tab to the run\'s own review', async () => {
    const api = renderWorkspace(`${BASE}?run=${RUN_ID}&scenario=s1-pass`)
    const user = userEvent.setup()
    const happy = await screen.findByRole('article', { name: 'Happy path' })
    await user.click(await within(happy).findByRole('button', { name: 'Approve' }))
    await waitFor(() => expect(puts(api, RUN_ID).length).toBeGreaterThan(0), { timeout: 4000 })
    const body = JSON.parse(String(puts(api, RUN_ID).at(-1)?.[1]?.body)) as { review: { files: Record<string, { verdict: string }> } }
    expect(body.review.files['s1-pass']?.verdict).toBe('approved')
    expect(puts(api, SESSION_ID)).toHaveLength(0)
  })

  it('opens on the newest run when the session has no captures', async () => {
    renderWorkspace(BASE, [RUN, OLD_RUN], [])
    await waitFor(() => expect(screen.getByTestId('where')).toHaveTextContent(`${BASE}?run=${RUN_ID}`))
    expect(within(await rail()).queryByRole('list', { name: 'Evidence items' })).not.toBeInTheDocument()
    expect(await within(await rail()).findByRole('list', { name: 'Linked test runs' })).toBeInTheDocument()
  })

  it('keeps the empty state with neither captures nor runs', async () => {
    renderWorkspace(BASE, [], [])
    expect(await screen.findByText('No evidence')).toBeInTheDocument()
  })

  it('goes back to a capture from the rail', async () => {
    renderWorkspace(`${BASE}?run=${RUN_ID}&scenario=s1-pass`)
    const user = userEvent.setup()
    await user.click(await within(await rail()).findByRole('button', { name: 'dismiss.webm (video)' }))
    expect(screen.getByTestId('where')).toHaveTextContent(`${BASE}/dismiss.webm`)
    expect(screen.getByTestId('where')).not.toHaveTextContent('run=')
    expect(await screen.findByRole('toolbar', { name: 'Evidence' })).toBeInTheDocument()
  })
})
