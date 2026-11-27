import { mergeComments } from '@scout/shared'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { SessionContext } from '@/lib/session-context'
import { JournalContext } from '@/state/journal-context'
import { ReviewStateContext, type ReviewContextValue } from '@/state/review-context'
import { reviewFixture, SESSION_ID, sessionDetailFixture } from '@/test/fixtures'
import { makeEntry, makeJournal } from '@/test/journal'
import { AgentNotes } from './AgentNotes'

vi.mock('@streamdown/mermaid', () => ({
  mermaid: { name: 'mermaid', type: 'diagram', language: 'mermaid', getMermaid: () => ({ initialize() {}, render: async () => ({ svg: '<svg />' }) }) },
}))
vi.mock('sonner', async () => (await import('@/test/mock-sonner')).sonnerModuleMock())

const review = reviewFixture()

function renderNotes(entries: ReturnType<typeof makeEntry>[], dispatch = vi.fn()) {
  const value: ReviewContextValue = {
    state: { review, pendingReject: null, atEnd: false },
    items: sessionDetailFixture.tree.files,
    itemKind: 'file',
    dispatch,
    comments: mergeComments(review, null),
    commentsFor: () => [],
    fileReview: () => null,
    draftFor: () => '',
    setDraft: () => {},
    unsavedDrafts: [],
    setVerdict: () => false,
    progress: { reviewed: 0, total: 1 },
    resolutions: null,
    saveStatus: 'idle',
    flushSave: () => Promise.resolve(true),
    reload: () => {},
  }
  render(
    <MemoryRouter>
      <SessionContext.Provider value={{ sessionId: SESSION_ID, detail: sessionDetailFixture, reload: () => {} }}>
        <ReviewStateContext.Provider value={value}>
          <JournalContext.Provider value={{ journal: makeJournal(entries), loading: false, error: null, reload: () => {} }}>
            <AgentNotes />
          </JournalContext.Provider>
        </ReviewStateContext.Provider>
      </SessionContext.Provider>
    </MemoryRouter>,
  )
  return dispatch
}

const ENTRIES = [
  makeEntry('j1', { kind: 'decision', title: 'Poll first', file: null, createdAt: '2026-10-25T09:00:00.000Z', supersededBy: 'j3' }),
  makeEntry('j2', { kind: 'caveat', title: 'A file note', file: 'src/other.ts', createdAt: '2026-10-26T09:00:00.000Z' }),
  makeEntry('j3', { kind: 'decision', title: 'Stream after all', file: null, createdAt: '2026-10-26T11:00:00.000Z' }),
  makeEntry('j4', { kind: 'summary', title: 'Overall approach', file: null, createdAt: '2026-10-26T12:00:00.000Z' }),
]

afterEach(() => vi.restoreAllMocks())

describe('AgentNotes', () => {
  it('lists the session-level notes in the order written, superseded ones struck through and linking to the replacement, and none tied to a file', () => {
    renderNotes(ENTRIES)
    const titles = screen.getAllByRole('article').map((article) => article.getAttribute('data-journal-id'))
    expect(titles).toEqual(['j1', 'j3', 'j4'])
    const old = screen.getByRole('article', { name: 'Poll first' })
    expect(within(old).getByRole('heading', { name: 'Poll first' })).toHaveClass('line-through')
    expect(within(old).getByRole('button', { name: /Superseded by j3/ })).toBeInTheDocument()
    expect(screen.queryByText('A file note')).not.toBeInTheDocument()
  })

  it('replies on a note with an overall comment carrying about', async () => {
    const dispatch = renderNotes(ENTRIES)
    const note = screen.getByRole('article', { name: 'Overall approach' })
    await userEvent.click(within(note).getByRole('button', { name: 'Reply' }))
    expect(within(note).getByText(/Replying to Scout/)).toHaveTextContent('Replying to Scout · Overall approach')
    await userEvent.type(within(note).getByRole('textbox'), 'Fine by me')
    await userEvent.click(within(note).getByRole('button', { name: 'Comment' }))
    await waitFor(() => expect(dispatch).toHaveBeenCalledWith({ type: 'ADD_COMMENT', target: { kind: 'overall', ref: null }, body: 'Fine by me', about: 'j4' }))
  })

  it('shows an empty state without session-level notes', () => {
    renderNotes([ENTRIES[1]!])
    expect(screen.getByText('No notes yet')).toBeInTheDocument()
  })
})
