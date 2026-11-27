import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { sessionSummary, testRunSummary, worktreeSummary } from '@/test/fixtures'
import { calls, json, stubApi } from '@/test/worktree-api'
import { ThemeProvider } from '@/theme'
import { WorktreeDetailPage } from './WorktreeDetailPage'

vi.mock('sonner', () => ({ toast: { error: vi.fn(), info: vi.fn(), success: vi.fn(), warning: vi.fn() } }))

const ID = 'aaaaaaaaaaaa'
const BASE = worktreeSummary({ id: ID, name: 'trial-bar' })
const PATH = BASE.path

function renderPage() {
  return render(
    <ThemeProvider>
      <MemoryRouter initialEntries={[`/w/${ID}`]}>
        <Routes>
          <Route path="/" element={<p>Worktree list route</p>} />
          <Route path="/w/:id" element={<WorktreeDetailPage />} />
        </Routes>
      </MemoryRouter>
    </ThemeProvider>,
  )
}

describe('WorktreeDetailPage', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
    vi.clearAllMocks()
  })

  it('shows the worktree with its path once, one Start menu of copy-only commands and an empty sessions note', async () => {
    const fetchMock = stubApi({ [`GET /api/worktrees/${ID}`]: () => json(200, { ...BASE, linkedSessions: [] }) })
    renderPage()
    const user = userEvent.setup()
    expect(await screen.findByRole('heading', { level: 1, name: 'trial-bar' })).toBeInTheDocument()
    expect(within(screen.getByRole('main')).getByRole('link', { name: 'Work' })).toHaveAttribute('href', '/')
    expect(screen.getByText('QI-15472')).toBeInTheDocument()
    expect(screen.getByText('3 ahead · 1 behind')).toBeInTheDocument()
    expect(screen.getByText('No sessions for this work item yet.')).toBeInTheDocument()
    // The three big start cards are one menu.
    expect(screen.queryByRole('group', { name: 'Development' })).not.toBeInTheDocument()
    expect(screen.getAllByText(PATH)).toHaveLength(1)
    await user.click(screen.getByRole('button', { name: /Start a session in trial-bar/ }))
    const commands = { 'Development review': '/scout-development-review', 'PR review': '/scout-pr-review <PR-URL>', 'Test run': '/scout-feature-test <feature>' }
    for (const [title, command] of Object.entries(commands)) {
      const item = await screen.findByRole('menuitem', { name: new RegExp(title) })
      expect(item).toHaveTextContent(command)
    }
    await user.click(screen.getByRole('menuitem', { name: /Test run/ }))
    expect(await navigator.clipboard.readText()).toBe('/scout-feature-test <feature>')
    await user.click(screen.getByRole('button', { name: 'Copy path' }))
    expect(await navigator.clipboard.readText()).toBe(PATH)
    expect(calls(fetchMock)).toContain(`GET /api/worktrees/${ID}`)
  })

  it('lists the linked sessions as the session cards and archives one', async () => {
    let archived = false
    const run = testRunSummary({ id: 'run-1', title: 'Trial run' })
    const review = sessionSummary({ id: 's1', title: 'Trial countdown bar' })
    const fetchMock = stubApi({
      [`GET /api/worktrees/${ID}`]: () => json(200, { ...BASE, sessions: { 'code-review': 1, 'pr-review': 0, 'test-run': 1 }, linkedSessions: archived ? [run] : [review, run] }),
      'POST /api/sessions/s1/archive': () => {
        archived = true
        return json(200, { id: 's1' })
      },
    })
    renderPage()
    const user = userEvent.setup()
    const card = await screen.findByRole('link', { name: 'Trial countdown bar' })
    expect(card).toHaveAttribute('data-href', '/s/s1')
    expect(screen.getByRole('link', { name: 'Trial run' })).toHaveAttribute('data-href', '/t/run-1')
    await user.click(screen.getByRole('button', { name: 'Archive Trial countdown bar' }))
    await waitFor(() => expect(screen.queryByRole('link', { name: 'Trial countdown bar' })).not.toBeInTheDocument())
    expect(calls(fetchMock)).toContain('POST /api/sessions/s1/archive')
    expect(screen.getByRole('link', { name: 'Trial run' })).toBeInTheDocument()
  })

  it('deletes the worktree and goes back to the list', async () => {
    stubApi({
      [`GET /api/worktrees/${ID}`]: () => json(200, { ...BASE, linkedSessions: [] }),
      [`DELETE /api/worktrees/${ID}`]: () => new Response(null, { status: 204 }),
    })
    renderPage()
    const user = userEvent.setup()
    await user.click(await screen.findByRole('button', { name: 'Delete worktree' }))
    await user.click(within(await screen.findByRole('alertdialog', { name: 'Delete worktree?' })).getByRole('button', { name: 'Delete' }))
    expect(await screen.findByText('Worktree list route')).toBeInTheDocument()
  })

  it('refuses to delete a worktree with uncommitted changes', async () => {
    const fetchMock = stubApi({ [`GET /api/worktrees/${ID}`]: () => json(200, { ...BASE, uncommitted: 4, linkedSessions: [] }) })
    renderPage()
    const user = userEvent.setup()
    await user.click(await screen.findByRole('button', { name: 'Delete worktree' }))
    const dialog = await screen.findByRole('dialog')
    expect(dialog).toHaveTextContent('4 uncommitted changes')
    expect(within(dialog).queryByRole('button', { name: 'Delete' })).not.toBeInTheDocument()
    await user.click(within(dialog).getByRole('button', { name: 'Close' }))
    expect(calls(fetchMock).some((call) => call.startsWith('DELETE'))).toBe(false)
  })

  it('archives the linked sessions first, then deletes the worktree and goes back to Work', async () => {
    const detail = { ...BASE, sessions: { 'code-review': 2, 'pr-review': 0, 'test-run': 0 }, linkedSessions: [sessionSummary({ id: 's1', title: 'One' }), sessionSummary({ id: 's2', title: 'Two' })] }
    const fetchMock = stubApi({
      [`GET /api/worktrees/${ID}`]: () => json(200, detail),
      'POST /api/sessions/s1/archive': () => json(200, { id: 's1' }),
      'POST /api/sessions/s2/archive': () => json(200, { id: 's2' }),
      [`DELETE /api/worktrees/${ID}`]: () => new Response(null, { status: 204 }),
    })
    renderPage()
    const user = userEvent.setup()
    await user.click(await screen.findByRole('button', { name: 'Delete worktree' }))
    const archive = await screen.findByRole('alertdialog')
    expect(archive).toHaveTextContent('Archive them first')
    await user.click(within(archive).getByRole('button', { name: 'Archive sessions' }))
    const confirm = await screen.findByRole('alertdialog', { name: 'Delete worktree?' })
    expect(confirm).toHaveTextContent(PATH)
    expect(calls(fetchMock)).toEqual(expect.arrayContaining(['POST /api/sessions/s1/archive', 'POST /api/sessions/s2/archive']))
    await user.click(within(confirm).getByRole('button', { name: 'Delete' }))
    expect(await screen.findByText('Worktree list route')).toBeInTheDocument()
  })

  it('shows a git refusal in the delete dialog', async () => {
    stubApi({
      [`GET /api/worktrees/${ID}`]: () => json(200, { ...BASE, linkedSessions: [] }),
      [`DELETE /api/worktrees/${ID}`]: () => json(409, { error: 'git refused: worktree is locked', reason: 'git' }),
    })
    renderPage()
    const user = userEvent.setup()
    await user.click(await screen.findByRole('button', { name: 'Delete worktree' }))
    const dialog = await screen.findByRole('alertdialog')
    await user.click(within(dialog).getByRole('button', { name: 'Delete' }))
    expect(await within(dialog).findByRole('alert')).toHaveTextContent('git refused: worktree is locked')
  })
})
