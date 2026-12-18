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
    const commands = { 'Development review': '/scout-development-review', 'PR review': '/scout-pr-review <PR-URL>', Walkthrough: '/scout-walkthrough <what to show>', 'Full test run': '/scout-full-test <feature>' }
    for (const [title, command] of Object.entries(commands)) {
      const item = await screen.findByRole('menuitem', { name: new RegExp(title) })
      expect(item).toHaveTextContent(command)
    }
    await user.click(screen.getByRole('menuitem', { name: /Full test run/ }))
    expect(await navigator.clipboard.readText()).toBe('/scout-full-test <feature>')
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

  it('puts the running-app chip on each session card', async () => {
    const review = sessionSummary({ id: 's1', title: 'Trial countdown bar' })
    stubApi({ [`GET /api/worktrees/${ID}`]: () => json(200, { ...BASE, appUrl: 'http://localhost:8098', sessions: { 'code-review': 1, 'pr-review': 0, 'test-run': 0 }, linkedSessions: [review] }) })
    renderPage()
    const card = await screen.findByRole('link', { name: 'Trial countdown bar' })
    const chip = card.querySelector('[data-chip="app"]')
    expect(chip).toHaveAttribute('href', 'http://localhost:8098')
    expect(chip).toHaveTextContent('running · :8098')
  })

  function plan(over: Record<string, unknown> = {}) {
    return { worktreeId: ID, name: 'trial-bar', path: PATH, branch: 'qi-15472-trial-bar', pr: null, merged: false, sessions: [], uncommitted: 0, unpushed: 0, deleteBranch: false, blockers: [], instructions: '', ...over }
  }

  it('disposes the worktree after showing what goes, and goes back to Work', async () => {
    const fetchMock = stubApi({
      [`GET /api/worktrees/${ID}`]: () => json(200, { ...BASE, linkedSessions: [] }),
      [`GET /api/worktrees/${ID}/dispose`]: () => json(200, plan({ merged: true, deleteBranch: true, sessions: [{ id: 's1', title: 'One' }] })),
      [`POST /api/worktrees/${ID}/dispose`]: () => json(200, { archived: ['s1'], removed: true, branchDeleted: true }),
    })
    renderPage()
    const user = userEvent.setup()
    await user.click(await screen.findByRole('button', { name: 'Dispose' }))
    const dialog = await screen.findByRole('alertdialog', { name: 'Dispose this work?' })
    expect(await within(dialog).findByText('Archive 1 session as Done.')).toBeInTheDocument()
    expect(dialog).toHaveTextContent('Delete the local branch qi-15472-trial-bar (its PR is merged).')
    expect(dialog).toHaveTextContent('The branch on GitHub is never touched.')
    await user.click(within(dialog).getByRole('button', { name: 'Dispose' }))
    expect(await screen.findByText('Worktree list route')).toBeInTheDocument()
    expect(calls(fetchMock)).toContain(`POST /api/worktrees/${ID}/dispose`)
  })

  it('shows what blocks a dispose and copies instructions for Claude instead', async () => {
    const instructions = 'Clean up the finished work in /x.'
    const fetchMock = stubApi({
      [`GET /api/worktrees/${ID}`]: () => json(200, { ...BASE, uncommitted: 4, linkedSessions: [] }),
      [`GET /api/worktrees/${ID}/dispose`]: () => json(200, plan({ uncommitted: 4, blockers: [{ kind: 'dirty', message: '4 uncommitted changes in the worktree.' }], instructions })),
    })
    renderPage()
    const user = userEvent.setup()
    await user.click(await screen.findByRole('button', { name: 'Dispose' }))
    const dialog = await screen.findByRole('alertdialog', { name: "Can't dispose yet" })
    expect(await within(dialog).findByText('4 uncommitted changes in the worktree.')).toBeInTheDocument()
    expect(within(dialog).queryByRole('button', { name: 'Dispose' })).not.toBeInTheDocument()
    await user.click(within(dialog).getByRole('button', { name: 'Copy instructions for Claude' }))
    expect(await navigator.clipboard.readText()).toBe(instructions)
    expect(calls(fetchMock).some((call) => call.startsWith('POST'))).toBe(false)
  })

  it('shows a refusal in the dispose dialog', async () => {
    stubApi({
      [`GET /api/worktrees/${ID}`]: () => json(200, { ...BASE, linkedSessions: [] }),
      [`GET /api/worktrees/${ID}/dispose`]: () => json(200, plan()),
      [`POST /api/worktrees/${ID}/dispose`]: () => json(409, { error: 'git refused: worktree is locked', reason: 'git' }),
    })
    renderPage()
    const user = userEvent.setup()
    await user.click(await screen.findByRole('button', { name: 'Dispose' }))
    const dialog = await screen.findByRole('alertdialog', { name: 'Dispose this work?' })
    await within(dialog).findByText('No sessions to archive.')
    await user.click(within(dialog).getByRole('button', { name: 'Dispose' }))
    expect(await within(dialog).findByText('git refused: worktree is locked')).toBeInTheDocument()
  })
})
