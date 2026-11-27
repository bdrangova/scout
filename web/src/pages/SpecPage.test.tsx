import type { Journal, SessionDetail } from '@scout/shared'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, useLocation } from 'react-router'
import { afterAll, describe, expect, it, vi } from 'vitest'
import { RailSlotOutlet, RailSlotProvider } from '@/components/layout/RailSlot'
import { SessionContext } from '@/lib/session-context'
import { JournalContext } from '@/state/journal-context'
import { ReviewProvider } from '@/state/ReviewProvider'
import { commentFixture, reviewFixture, reviewResponseFixture, SESSION_ID, sessionDetailFixture } from '@/test/fixtures'
import { makeEntry, makeJournal } from '@/test/journal'
import { mockReviewApi } from '@/test/mock-api'
import { SpecPage } from './SpecPage'

vi.mock('@streamdown/mermaid', () => ({
  mermaid: { name: 'mermaid', type: 'diagram', language: 'mermaid', getMermaid: () => ({ initialize() {}, render: async () => ({ svg: '' }) }) },
}))

const CONTENTS: Record<string, string> = {
  'spec/jira.md': '# QI-15472: Trial bar\n\n## Acceptance criteria\n\n1. Shows the days left.',
  'spec/plan.md': '# Plan\n\n- Hook first\n- Then the component',
  'spec/design.html': '<!doctype html><html><head><title>Design</title></head><body><h1>Trial bar states</h1></body></html>',
}

const detail: SessionDetail = {
  ...sessionDetailFixture,
  spec: [
    { path: 'jira.md', type: 'jira', title: 'QI-15472: Trial bar', url: 'https://example.atlassian.net/browse/QI-15472', sourcePath: null, capturedAt: null },
    { path: 'plan.md', type: 'markdown', title: 'Implementation plan', url: null, sourcePath: '/Users/alex/.claude/plans/trial-bar.md', capturedAt: null },
    { path: 'design.html', type: 'artifact', title: 'Trial bar design', url: 'https://claude.ai/artifact/example', sourcePath: null, capturedAt: null },
  ],
}

function Where() {
  const { search } = useLocation()
  return <output data-testid="search">{search}</output>
}

interface SpecOptions {
  review?: ReturnType<typeof reviewFixture>
  path?: string
  detail?: SessionDetail
  journal?: Journal | null
}

function renderSpec({ review = reviewFixture(), path = '/', detail: shown = detail, journal = null }: SpecOptions = {}) {
  const api = mockReviewApi(reviewResponseFixture(review), { contents: CONTENTS })
  render(
    <MemoryRouter initialEntries={[path]}>
      <SessionContext.Provider value={{ sessionId: SESSION_ID, detail: shown, reload: () => {} }}>
        <JournalContext.Provider value={{ journal, loading: false, error: null, reload: () => {} }}>
          <ReviewProvider>
            <RailSlotProvider>
              <aside>
                <RailSlotOutlet />
              </aside>
              <SpecPage />
              <Where />
            </RailSlotProvider>
          </ReviewProvider>
        </JournalContext.Provider>
      </SessionContext.Provider>
    </MemoryRouter>,
  )
  return api
}

const rail = () => within(screen.getByRole('complementary'))
const search = () => screen.getByTestId('search').textContent

describe('SpecPage', () => {
  afterAll(() => {
    vi.unstubAllGlobals()
  })

  describe('Full view', () => {
    it('is the default: one document (the ticket first) using the content area, the others only in the rail', async () => {
      renderSpec()
      const jira = await screen.findByRole('article', { name: 'Jira spec' })
      expect(await within(jira).findByRole('heading', { level: 2, name: 'Acceptance criteria' })).toBeInTheDocument()
      expect(screen.getAllByRole('article')).toHaveLength(1)
      expect(screen.getByRole('group', { name: 'Spec view' })).toBeInTheDocument()
      expect(within(screen.getByRole('group', { name: 'Spec view' })).getByRole('button', { name: /Full/ })).toHaveAttribute('aria-pressed', 'true')
      expect(rail().getByText('Documents')).toBeInTheDocument()
      expect(rail().getAllByRole('button').map((button) => button.textContent)).toEqual(expect.arrayContaining([expect.stringContaining('Implementation plan')]))
    })

    it('opens a document from the rail and steps with the arrow keys, ticket, spec documents, then extras', async () => {
      renderSpec({ detail: { ...detail, extras: [{ path: 'architecture.md', type: 'markdown', title: 'Architecture' }] } })
      await screen.findByRole('article', { name: 'Jira spec' })
      fireEvent.keyDown(window, { key: 'ArrowRight' })
      expect(await screen.findByRole('article', { name: 'Markdown spec' })).toBeInTheDocument()
      expect(search()).toBe('?doc=spec%3Aplan.md')
      fireEvent.keyDown(window, { key: 'ArrowRight' })
      expect(await screen.findByRole('article', { name: 'Artifact spec' })).toBeInTheDocument()
      fireEvent.keyDown(window, { key: 'ArrowRight' })
      expect(await screen.findByRole('article', { name: 'Architecture' })).toBeInTheDocument()
      expect(search()).toBe('?doc=extra%3Aarchitecture.md')
      fireEvent.keyDown(window, { key: 'ArrowLeft' })
      expect(await screen.findByRole('article', { name: 'Artifact spec' })).toBeInTheDocument()
      fireEvent.click(within(screen.getByRole('complementary')).getByRole('button', { name: /Implementation plan/ }))
      expect(await screen.findByRole('article', { name: 'Markdown spec' })).toBeInTheDocument()
    })

    it('has one comment entry: the Comment button and C open the same box, and a comment is saved with the spec path as its ref', async () => {
      const api = renderSpec()
      const jira = await screen.findByRole('article', { name: 'Jira spec' })
      const user = userEvent.setup()
      expect(within(jira).queryByRole('button', { name: 'Comment on QI-15472: Trial bar' })).not.toBeInTheDocument()
      await user.click(screen.getByRole('button', { name: /^Comment/ }))
      const box = await within(jira).findByRole('textbox', { name: 'Comment on QI-15472: Trial bar' })
      await user.type(box, 'AC 3 is not covered.')
      await user.click(within(jira).getByRole('button', { name: 'Comment' }))
      await waitFor(() => expect(api.puts.at(-1)?.review.comments.at(-1)?.target).toEqual({ kind: 'spec', ref: 'jira.md' }), { timeout: 1500 })
    })

    it('opens the comment box with C', async () => {
      renderSpec()
      const jira = await screen.findByRole('article', { name: 'Jira spec' })
      fireEvent.keyDown(window, { key: 'c' })
      expect(await within(jira).findByRole('textbox', { name: 'Comment on QI-15472: Trial bar' })).toBeInTheDocument()
    })

    it('lists existing comments of the open document', async () => {
      renderSpec({ review: reviewFixture({ comments: [commentFixture('c1', { kind: 'spec', ref: 'plan.md' }, 'Step 2 is missing.')], nextCommentId: 2 }), path: '/?doc=spec%3Aplan.md' })
      const plan = await screen.findByRole('article', { name: 'Markdown spec' })
      expect(await within(plan).findByText('Step 2 is missing.')).toBeInTheDocument()
      expect(within(plan).getByRole('heading', { level: 2, name: 'plan.md' })).toBeInTheDocument()
      expect(within(plan).getByText('Implementation plan')).toBeInTheDocument()
      expect(within(plan).getByLabelText('Local file')).toHaveAttribute('title', 'Local file: /Users/alex/.claude/plans/trial-bar.md')
      expect(await within(plan).findByText('Hook first')).toBeInTheDocument()
    })

    it('renders the Jira ticket and the artifact with their links', async () => {
      const api = renderSpec({ path: '/?doc=spec%3Adesign.html' })
      const artifact = await screen.findByRole('article', { name: 'Artifact spec' })
      expect(within(artifact).getByRole('link', { name: 'Open on claude.ai' })).toHaveAttribute('href', 'https://claude.ai/artifact/example')
      const frame = await within(artifact).findByTitle('Trial bar design')
      expect(frame.getAttribute('sandbox')).not.toContain('allow-same-origin')
      expect(frame.getAttribute('srcdoc')).toContain('<h1>Trial bar states</h1>')
      expect(api.fetchMock.mock.calls.map((call) => String(call[0]))).toContain(`/api/sessions/${SESSION_ID}/spec/design.html`)
    })

    it('reads the old scroll mode as Full', async () => {
      renderSpec({ path: '/?mode=scroll' })
      expect(await screen.findByRole('article', { name: 'Jira spec' })).toBeInTheDocument()
    })
  })

  describe('Grid view', () => {
    it('shows a tile per document with its kind and comments, and a tile opens that document in Full', async () => {
      renderSpec({ review: reviewFixture({ comments: [commentFixture('c1', { kind: 'spec', ref: 'plan.md' }, 'Step 2 is missing.')], nextCommentId: 2 }), path: '/?mode=grid' })
      const grid = await screen.findByRole('list', { name: 'All documents' })
      expect(screen.queryByRole('article')).not.toBeInTheDocument()
      const [jira, plan, artifact] = within(grid).getAllByRole('listitem')
      expect(jira).toHaveTextContent('Jira ticket')
      expect(plan).toHaveTextContent('Implementation plan')
      expect(plan).toHaveTextContent('plan.md')
      expect(await within(plan!).findByText('1 open comment')).toBeInTheDocument()
      expect(artifact).toHaveTextContent('Exported artifact')

      await userEvent.setup().click(within(grid).getByRole('button', { name: 'Open Implementation plan' }))
      expect(await screen.findByRole('article', { name: 'Markdown spec' })).toBeInTheDocument()
      expect(screen.queryByRole('list', { name: 'All documents' })).not.toBeInTheDocument()
      expect(search()).toBe('?doc=spec%3Aplan.md')
    })

    it('flips with G and F, and the switch', async () => {
      renderSpec()
      await screen.findByRole('article', { name: 'Jira spec' })
      fireEvent.keyDown(window, { key: 'g' })
      expect(await screen.findByRole('list', { name: 'All documents' })).toBeInTheDocument()
      expect(search()).toBe('?mode=grid')
      fireEvent.keyDown(window, { key: 'f' })
      expect(await screen.findByRole('article', { name: 'Jira spec' })).toBeInTheDocument()
      await userEvent.setup().click(within(screen.getByRole('group', { name: 'Spec view' })).getByRole('button', { name: /Grid/ }))
      expect(await screen.findByRole('list', { name: 'All documents' })).toBeInTheDocument()
    })
  })

  describe('Agent notes', () => {
    const journal = makeJournal([
      makeEntry('n1', { file: null, title: 'Chose polling', body: 'Because the stream drops.', supersededBy: 'n2' }),
      makeEntry('n2', { file: null, title: 'Chose the stream', body: 'After all it is stable.' }),
      makeEntry('f1', { file: 'src/a.ts', title: 'A file note' }),
    ])

    it('is the last document, with the session-level notes only', async () => {
      renderSpec({ journal, path: '/?doc=notes' })
      const notes = await screen.findByRole('region', { name: 'Agent notes' })
      expect(within(notes).getByText('Chose polling')).toBeInTheDocument()
      expect(within(notes).getByText('Chose the stream')).toBeInTheDocument()
      expect(within(notes).queryByText('A file note')).not.toBeInTheDocument()
      expect(screen.queryByRole('button', { name: /^Comment/ })).not.toBeInTheDocument()
      const buttons = rail().getAllByRole('button')
      expect(buttons.at(-1)).toHaveTextContent('Agent notes')
    })

    it('is not listed when there are only file notes', async () => {
      renderSpec({ journal: makeJournal([makeEntry('f1', { file: 'src/a.ts' })]) })
      await screen.findByRole('article', { name: 'Jira spec' })
      expect(rail().queryByRole('button', { name: /Agent notes/ })).not.toBeInTheDocument()
    })
  })

  it('shows the empty state when there is nothing', async () => {
    renderSpec({ detail: { ...detail, spec: [], extras: [] } })
    expect(await screen.findByText('No documents')).toBeInTheDocument()
    expect(screen.queryByRole('article')).not.toBeInTheDocument()
  })
})
