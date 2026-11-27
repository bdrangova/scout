import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MotionGlobalConfig } from 'motion/react'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router'
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { SessionShell } from '@/components/layout/SessionShell'
import { SessionContext } from '@/lib/session-context'
import { ReviewProvider } from '@/state/ReviewProvider'
import { reviewResponseFixture, SESSION_ID, sessionDetailFixture } from '@/test/fixtures'
import { mockReviewApi } from '@/test/mock-api'
import { stubEventSource } from '@/test/mock-event-source'
import { ThemeProvider } from '@/theme/ThemeProvider'
import { FilesPage } from './FilesPage'

vi.mock('@pierre/diffs/react', () => ({
  PatchDiff: ({ patch }: { patch: string }) => <pre data-testid="patch-diff">{patch}</pre>,
  WorkerPoolContextProvider: ({ children }: { children: React.ReactNode }) => children,
}))
vi.mock('sonner', async () => (await import('@/test/mock-sonner')).sonnerModuleMock())
vi.mock('@tanstack/react-virtual', async () => (await import('@/test/mock-virtualizer')).virtualizerModuleMock())
// The diagram itself is tested on its own (DiagramView.test.tsx); here it only has to say it is on screen.
vi.mock('@/components/blueprint/DiagramPane', () => ({ DiagramPane: () => <div data-testid="diagram-pane" /> }))

const files = sessionDetailFixture.tree.files
const P0 = files[0]?.path ?? ''
const MODE_KEY = `scout:changes-mode:${SESSION_ID}`

function Where() {
  const { pathname, search } = useLocation()
  return <output data-testid="where">{pathname + search}</output>
}

function renderChanges(initialPath: string) {
  stubEventSource()
  mockReviewApi(reviewResponseFixture())
  render(
    <ThemeProvider defaultTheme="light">
      <MemoryRouter initialEntries={[initialPath]}>
        <Routes>
          <Route
            path="/s/:id"
            element={
              <SessionContext.Provider value={{ sessionId: SESSION_ID, detail: sessionDetailFixture, reload: () => {} }}>
                <ReviewProvider>
                  <SessionShell />
                  <Where />
                </ReviewProvider>
              </SessionContext.Provider>
            }
          >
            <Route path="files" element={<FilesPage />} />
            <Route path="files/*" element={<FilesPage />} />
          </Route>
        </Routes>
      </MemoryRouter>
    </ThemeProvider>,
  )
}

const where = () => screen.getByTestId('where').textContent
const switchTo = (name: 'Diagram' | 'Grid' | 'File') => userEvent.click(within(screen.getByRole('group', { name: 'Changes view' })).getByRole('button', { name }))
const pressed = () => within(screen.getByRole('group', { name: 'Changes view' })).getAllByRole('button').filter((button) => button.getAttribute('aria-pressed') === 'true').map((button) => button.textContent)

describe('the Changes page views', () => {
  beforeAll(() => {
    MotionGlobalConfig.skipAnimations = true
  })
  beforeEach(() => {
    window.localStorage.clear()
  })
  afterAll(() => {
    vi.unstubAllGlobals()
  })

  it('opens a session never opened before on the Diagram, with no status filters and the timeline off', async () => {
    renderChanges(`/s/${SESSION_ID}/files`)
    expect(await screen.findByTestId('diagram-pane')).toBeInTheDocument()
    expect(pressed()).toEqual(['Diagram'])
    expect(screen.queryByRole('group', { name: 'Show files' })).not.toBeInTheDocument()
    expect(screen.queryByRole('article')).not.toBeInTheDocument()
    expect(screen.getByRole('region', { name: 'Commits' })).toHaveAttribute('aria-disabled', 'true')
    expect(screen.queryByRole('tree')).not.toBeInTheDocument()
    expect(where()).toBe(`/s/${SESSION_ID}/files`)
  })

  it('opens the view last used in this session, and only this session', async () => {
    window.localStorage.setItem(MODE_KEY, 'grid')
    window.localStorage.setItem('scout:changes-mode:another-session', 'swipe')
    renderChanges(`/s/${SESSION_ID}/files`)
    expect(await screen.findByRole('list', { name: 'All files' })).toBeInTheDocument()
    expect(where()).toBe(`/s/${SESSION_ID}/files/${P0}?mode=grid`)
    expect(pressed()).toEqual(['Grid'])
  })

  it('lets an explicit ?mode= and a file deep link win over the remembered view', async () => {
    window.localStorage.setItem(MODE_KEY, 'grid')
    renderChanges(`/s/${SESSION_ID}/files?mode=diagram`)
    expect(await screen.findByTestId('diagram-pane')).toBeInTheDocument()
    expect(pressed()).toEqual(['Diagram'])
  })

  it('opens a file deep link in the File view', async () => {
    window.localStorage.setItem(MODE_KEY, 'diagram')
    renderChanges(`/s/${SESSION_ID}/files/${P0}`)
    expect(await screen.findByRole('article', { name: P0 })).toBeInTheDocument()
    expect(pressed()).toEqual(['File'])
  })

  it('switches views from the one toolbar row and remembers the choice', async () => {
    renderChanges(`/s/${SESSION_ID}/files`)
    await screen.findByTestId('diagram-pane')
    await switchTo('Grid')
    expect(await screen.findByRole('list', { name: 'All files' })).toBeInTheDocument()
    expect(where()).toBe(`/s/${SESSION_ID}/files/${P0}?mode=grid`)
    // The status filters and the file types share the row with the view switch.
    const toolbar = screen.getByRole('toolbar', { name: 'Changes' })
    expect(within(toolbar).getByRole('group', { name: 'Changes view' })).toBeInTheDocument()
    expect(within(toolbar).getByRole('group', { name: 'Show files' })).toBeInTheDocument()
    expect(window.localStorage.getItem(MODE_KEY)).toBe('grid')

    await switchTo('File')
    expect(await screen.findByRole('article', { name: P0 })).toBeInTheDocument()
    expect(where()).toBe(`/s/${SESSION_ID}/files/${P0}?mode=swipe`)
    expect(screen.getByRole('region', { name: 'Commits' })).not.toHaveAttribute('aria-disabled')

    await switchTo('Diagram')
    expect(await screen.findByTestId('diagram-pane')).toBeInTheDocument()
    expect(where()).toBe(`/s/${SESSION_ID}/files?mode=diagram`)
    expect(window.localStorage.getItem(MODE_KEY)).toBe('diagram')
  })

  it('has the keys D, G and F for the three views', async () => {
    renderChanges(`/s/${SESSION_ID}/files`)
    await screen.findByTestId('diagram-pane')
    fireEvent.keyDown(window, { key: 'g' })
    expect(await screen.findByRole('list', { name: 'All files' })).toBeInTheDocument()
    fireEvent.keyDown(window, { key: 'f' })
    expect(await screen.findByRole('article', { name: P0 })).toBeInTheDocument()
    fireEvent.keyDown(window, { key: 'd' })
    expect(await screen.findByTestId('diagram-pane')).toBeInTheDocument()
    await waitFor(() => expect(pressed()).toEqual(['Diagram']))
  })

  it('has no verdict keys or commit stepping on the Diagram', async () => {
    renderChanges(`/s/${SESSION_ID}/files?mode=diagram`)
    await screen.findByTestId('diagram-pane')
    fireEvent.keyDown(window, { key: 'ArrowRight' })
    fireEvent.keyDown(window, { key: 'a' })
    fireEvent.keyDown(window, { key: ']' })
    expect(where()).toBe(`/s/${SESSION_ID}/files?mode=diagram`)
  })
})
