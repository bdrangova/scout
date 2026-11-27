import { mergeComments, progress, scenarioReviewItem, type ReviewItem, type Resolutions, type Review, type SessionDetail } from '@scout/shared'
import { render, screen } from '@testing-library/react'
import { Fragment, type ReactNode } from 'react'
import { MemoryRouter, Outlet, Route, Routes } from 'react-router'
import { vi } from 'vitest'
import { RailSlotProvider } from '@/components/layout/RailSlot'
import { PrReviewContext } from '@/components/prreview/pr-review-context'
import { ShellConfigProvider } from '@/components/layout/ShellConfigProvider'
import { SessionBar } from '@/components/layout/SessionBar'
import { SessionRail } from '@/components/layout/SessionRail'
import { SendProvider } from '@/components/send/SendProvider'
import { SendSheet } from '@/components/send/SendSheet'
import { SidebarProvider } from '@/components/layout/SidebarProvider'
import type { UnsavedDraft } from '@/lib/comment-drafts'
import { isTestRunDetail } from '@/lib/detail-kind'
import type { SessionKind } from '@/lib/paths'
import { SessionContext } from '@/lib/session-context'
import { ReviewStateContext, type ReviewContextValue, type SaveStatus } from '@/state/review-context'
import { reviewFixture, SESSION_ID, sessionDetailFixture, testRunDetailFixture } from '@/test/fixtures'
import { ThemeProvider } from '@/theme/ThemeProvider'

export interface ShellOptions {
  /** The session kind to render (default: the detail's kind, else a code review). Picks the shell config and the route prefix (`/s/:id` or `/t/:id`). */
  kind?: SessionKind
  /** Defaults to the code-review fixture, or the test-run fixture when `kind` is `test-run`. */
  detail?: SessionDetail
  review?: Review
  resolutions?: Resolutions | null
  saveStatus?: SaveStatus
  /** Composers holding text that was not added. */
  unsavedDrafts?: UnsavedDraft[]
  /** Wrap the bar in the Send provider and render the Send sheet, as a code or PR review has (default: none, as a test run has). */
  send?: boolean
  /** The page rendered in the content column (default: nothing). */
  page?: ReactNode
  /** Records the review actions the page dispatches (default: a mock nobody reads). */
  dispatch?: ReviewContextValue['dispatch']
  /** The stored review entry of a file (default: none). */
  fileReview?: ReviewContextValue['fileReview']
  /** What a verdict does (default: nothing, no comment attached). */
  setVerdict?: ReviewContextValue['setVerdict']
}

/**
 * The session bar and rail around a page, on the given route (`/s/:id/...`, or `/t/:id/...` for a test run), with a fixed review (no provider,
 * no network). The page can render into the rail with `RailSection`.
 */
export function renderShell(path: string, { kind: kindOption, detail: detailOption, review = reviewFixture(), resolutions = null, saveStatus = 'idle', page = null, send = false, unsavedDrafts = [], dispatch = vi.fn(), fileReview = () => null, setVerdict = () => false }: ShellOptions = {}) {
  const kind: SessionKind = kindOption ?? (detailOption && isTestRunDetail(detailOption) ? 'test-run' : 'code-review')
  const detail = detailOption ?? (kind === 'test-run' ? testRunDetailFixture : sessionDetailFixture)
  const items: readonly ReviewItem[] = isTestRunDetail(detail) ? detail.scenarios.map(scenarioReviewItem) : detail.tree.files
  const value: ReviewContextValue = {
    state: { review, pendingReject: null, atEnd: false },
    items,
    itemKind: kind === 'test-run' ? 'scenario' : 'file',
    dispatch,
    comments: mergeComments(review, resolutions),
    commentsFor: () => [],
    fileReview,
    draftFor: () => '',
    setDraft: () => {},
    unsavedDrafts,
    setVerdict,
    progress: progress(review, items),
    resolutions,
    saveStatus,
    flushSave: () => Promise.resolve(true),
    reload: () => {},
  }
  const Send = send ? SendProvider : Fragment
  const prReview = kind === 'pr-review' && !isTestRunDetail(detail) ? detail : null
  render(
    <ThemeProvider defaultTheme="light">
      <MemoryRouter initialEntries={[path]}>
        <SessionContext.Provider value={{ sessionId: SESSION_ID, detail, reload: () => {} }}>
          <ReviewStateContext.Provider value={value}>
            <PrReviewContext.Provider value={prReview}>
            <ShellConfigProvider kind={kind}>
              <Routes>
                <Route
                  path={kind === 'test-run' ? '/t/:id' : '/s/:id'}
                  element={
                    <SidebarProvider>
                      <RailSlotProvider>
                        <Send>
                          <SessionBar />
                          <SessionRail />
                          <main>
                            <Outlet />
                          </main>
                          {send && <SendSheet />}
                        </Send>
                      </RailSlotProvider>
                    </SidebarProvider>
                  }
                >
                  <Route path="*" element={page} />
                </Route>
              </Routes>
            </ShellConfigProvider>
            </PrReviewContext.Provider>
          </ReviewStateContext.Provider>
        </SessionContext.Provider>
      </MemoryRouter>
    </ThemeProvider>,
  )
  return { bar: screen.getByRole('banner') }
}
