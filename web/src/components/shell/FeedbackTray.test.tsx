import { mergeComments, progress } from '@scout/shared'
import { render, screen, within } from '@testing-library/react'
import { useState } from 'react'
import { MemoryRouter } from 'react-router'
import { describe, expect, it, vi } from 'vitest'
import { ShellConfigProvider } from '@/components/layout/ShellConfigProvider'
import { SessionContext } from '@/lib/session-context'
import { ReviewStateContext, type ReviewContextValue } from '@/state/review-context'
import { commentFixture, reviewFixture, SESSION_ID, sessionDetailFixture } from '@/test/fixtures'
import { AppShellContext, type AppShellValue } from './app-shell-context'
import { DockFeedback } from './FeedbackTray'

const FILES = sessionDetailFixture.tree.files
const FILE = FILES[0]!.path

function reviewValue(comments: ReturnType<typeof commentFixture>[]): ReviewContextValue {
  const review = reviewFixture({ comments })
  return {
    state: { review, pendingReject: null, atEnd: false }, items: FILES, itemKind: 'file', dispatch: vi.fn(), comments: mergeComments(review, null), commentsFor: () => [],
    fileReview: () => null, draftFor: () => '', setDraft: () => {}, unsavedDrafts: [], setVerdict: () => false, progress: progress(review, FILES), resolutions: null,
    saveStatus: 'idle', flushSave: () => Promise.resolve(true), reload: () => {},
  }
}

/** The app shell's part the dock plays: a slot element, handed to the session's `DockFeedback` as the target. */
function Harness({ comments }: { comments: ReturnType<typeof commentFixture>[] }) {
  const [target, setTarget] = useState<HTMLElement | null>(null)
  const shell = { feedbackTarget: target } as AppShellValue
  return (
    <MemoryRouter initialEntries={['/s/x']}>
      <div ref={setTarget} data-testid="slot" />
      <AppShellContext.Provider value={shell}>
        <SessionContext.Provider value={{ sessionId: SESSION_ID, detail: sessionDetailFixture, reload: () => {} }}>
          <ReviewStateContext.Provider value={reviewValue(comments)}>
            <ShellConfigProvider kind="code-review">
              <DockFeedback />
            </ShellConfigProvider>
          </ReviewStateContext.Provider>
        </SessionContext.Provider>
      </AppShellContext.Provider>
    </MemoryRouter>
  )
}

describe('DockFeedback', () => {
  it('lists the open comments of the session by file, each file a link to its card', async () => {
    render(<Harness comments={[commentFixture('c1', { kind: 'file', ref: FILE }, 'Day count is off by one.'), commentFixture('c2', { kind: 'file', ref: FILE }, 'Resolved already.', { resolvedAt: '2026-09-20T13:00:00.000Z' })]} />)
    const slot = screen.getByTestId('slot')
    const link = await within(slot).findByRole('link', { name: FILE.split('/').at(-1)! })
    expect(link).toHaveAttribute('href', `/s/${SESSION_ID}/files/${FILE.split('/').map(encodeURIComponent).join('/')}`)
    expect(within(slot).getByText('Day count is off by one.')).toBeInTheDocument()
    expect(within(slot).getByLabelText('1 open')).toBeInTheDocument()
  })

  it('says so when nothing is open', async () => {
    render(<Harness comments={[]} />)
    expect(await within(screen.getByTestId('slot')).findByText('No open comments in this session.')).toBeInTheDocument()
  })
})
