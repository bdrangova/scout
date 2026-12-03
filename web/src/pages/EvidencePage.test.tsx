import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { StrictMode } from 'react'
import { MemoryRouter, Outlet, Route, Routes, useLocation } from 'react-router'
import { afterAll, describe, expect, it, vi } from 'vitest'
import { SessionContext } from '@/lib/session-context'
import { ReviewProvider } from '@/state/ReviewProvider'
import { commentFixture, resolutionsFixture, reviewFixture, reviewResponseFixture, SESSION_ID, sessionDetailFixture } from '@/test/fixtures'
import { mockReviewApi } from '@/test/mock-api'
import { EvidencePage } from './EvidencePage'

vi.mock('@streamdown/mermaid', () => ({
  mermaid: { name: 'mermaid', type: 'diagram', language: 'mermaid', getMermaid: () => ({ initialize() {}, render: async () => ({ svg: '' }) }) },
}))
vi.mock('media-chrome/react', () => {
  const passthrough = ({ children }: { children?: React.ReactNode }) => <div>{children}</div>
  return {
    MediaController: passthrough,
    MediaControlBar: passthrough,
    MediaPlayButton: passthrough,
    MediaTimeRange: passthrough,
    MediaTimeDisplay: passthrough,
    MediaMuteButton: passthrough,
    MediaFullscreenButton: passthrough,
  }
})

function LocationProbe() {
  const { pathname, search } = useLocation()
  return <output data-testid="location">{pathname + search}</output>
}

function renderEvidence(initialPath: string, response = reviewResponseFixture()) {
  const api = mockReviewApi(response)
  render(
    <StrictMode>
      <MemoryRouter initialEntries={[initialPath]}>
        <Routes>
          <Route
            path="/s/:id"
            element={
              <SessionContext.Provider value={{ sessionId: SESSION_ID, detail: sessionDetailFixture, reload: () => {} }}>
                <ReviewProvider>
                  <Outlet />
                  <LocationProbe />
                </ReviewProvider>
              </SessionContext.Provider>
            }
          >
            <Route path="evidence" element={<EvidencePage />} />
            <Route path="evidence/*" element={<EvidencePage />} />
          </Route>
        </Routes>
      </MemoryRouter>
    </StrictMode>,
  )
  return api
}

const E1 = sessionDetailFixture.evidence[0]
const E2 = sessionDetailFixture.evidence[1]

describe('EvidencePage', () => {
  afterAll(() => {
    vi.unstubAllGlobals()
  })

  it('renders the item named in the URL using the whole area, with the position in the toolbar', async () => {
    renderEvidence(`/s/${SESSION_ID}/evidence/dismiss.webm`)
    const card = await screen.findByRole('article', { name: E2?.caption })
    expect(within(card).getByTestId('video-player')).toBeInTheDocument()
    expect(card.querySelector('video')).toHaveAttribute('src', `/api/sessions/${SESSION_ID}/evidence/dismiss.webm`)
    expect(within(card).getByText('Click the close button and reload.')).toBeInTheDocument()
    const toolbar = screen.getByRole('toolbar', { name: 'Evidence' })
    expect(within(toolbar).getByText('2 / 2')).toBeInTheDocument()
    expect(within(toolbar).getByRole('button', { name: 'Full' })).toHaveAttribute('aria-pressed', 'true')
    // One media, no thumbnail strip and no permanent comments column.
    expect(screen.queryByRole('list', { name: 'Evidence thumbnails' })).not.toBeInTheDocument()
    expect(within(card).queryByRole('complementary')).not.toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: /^Comments/ })).not.toBeInTheDocument()
  })

  it('defaults to the first item and → moves to the next one, updating the URL', async () => {
    renderEvidence(`/s/${SESSION_ID}/evidence`)
    await screen.findByRole('article', { name: E1?.caption })
    expect(screen.getByTestId('location')).toHaveTextContent(`/s/${SESSION_ID}/evidence/trial-bar.png`)
    expect(screen.getByText('1 / 2')).toBeInTheDocument()
    fireEvent.keyDown(window, { key: 'ArrowRight' })
    expect(await screen.findByText('2 / 2')).toBeInTheDocument()
    expect(screen.getByTestId('location')).toHaveTextContent(`/s/${SESSION_ID}/evidence/dismiss.webm`)
    fireEvent.keyDown(window, { key: 'ArrowLeft' })
    expect(await screen.findByText('1 / 2')).toBeInTheDocument()
  })

  it('shows the comments column only for an item that has comments, open ones first, resolved on demand', async () => {
    const review = reviewFixture({
      comments: [
        commentFixture('c1', { kind: 'evidence', ref: 'trial-bar.png' }, 'Badge overlaps the avatar.'),
        commentFixture('c2', { kind: 'evidence', ref: 'trial-bar.png' }, 'Old spacing issue.', { sentAt: '2026-09-21T12:00:00.000Z' }),
        commentFixture('c3', { kind: 'evidence', ref: 'dismiss.webm' }, 'On the other item.'),
      ],
      nextCommentId: 4,
    })
    const resolutions = resolutionsFixture({ c2: { status: 'resolved', note: 'Fixed the padding.', at: '2026-09-22T12:00:00.000Z', files: [] } })
    renderEvidence(`/s/${SESSION_ID}/evidence/trial-bar.png`, reviewResponseFixture(review, resolutions))
    const card = await screen.findByRole('article', { name: E1?.caption })
    expect(await within(card).findByText('Badge overlaps the avatar.')).toBeInTheDocument()
    expect(within(card).queryByText('Old spacing issue.')).not.toBeInTheDocument()
    expect(within(card).queryByText('On the other item.')).not.toBeInTheDocument()
    expect(within(card).queryByText('No comments yet.')).not.toBeInTheDocument()
    // The comments exist, the composer does not: one entry, the toolbar's Comment button.
    expect(within(card).queryByRole('textbox')).not.toBeInTheDocument()
    expect(within(card).queryByRole('button', { name: 'Comment on trial-bar.png' })).not.toBeInTheDocument()
    await userEvent.setup().click(within(card).getByRole('button', { name: 'Show 1 resolved' }))
    expect(within(card).getByText('Old spacing issue.')).toBeInTheDocument()
    expect(within(card).getByText('Fixed the padding.')).toBeInTheDocument()
  })

  it('opens the composer from the toolbar button and saves a comment with the evidence path as its ref', async () => {
    const api = renderEvidence(`/s/${SESSION_ID}/evidence/trial-bar.png`)
    const card = await screen.findByRole('article', { name: E1?.caption })
    const user = userEvent.setup()
    expect(screen.queryByRole('textbox', { name: 'Comment on trial-bar.png' })).not.toBeInTheDocument()
    await user.click(within(screen.getByRole('toolbar', { name: 'Evidence' })).getByRole('button', { name: 'Comment C' }))
    const box = await screen.findByRole('textbox', { name: 'Comment on trial-bar.png' })
    expect(box).toHaveFocus()
    await user.type(box, 'Looks right.')
    await user.click(within(card).getByRole('button', { name: 'Comment' }))
    await waitFor(() => expect(api.puts.at(-1)?.review.comments[0]?.target).toEqual({ kind: 'evidence', ref: 'trial-bar.png' }), { timeout: 1500 })
    expect(screen.queryByRole('textbox', { name: 'Comment on trial-bar.png' })).not.toBeInTheDocument()
  })

  it('opens the composer with C and closes it again with Esc, taking the empty column with it', async () => {
    renderEvidence(`/s/${SESSION_ID}/evidence/trial-bar.png`)
    const card = await screen.findByRole('article', { name: E1?.caption })
    fireEvent.keyDown(window, { key: 'c' })
    const box = await screen.findByRole('textbox', { name: 'Comment on trial-bar.png' })
    expect(within(card).getByRole('complementary')).toBeInTheDocument()
    fireEvent.keyDown(box, { key: 'Escape' })
    await waitFor(() => expect(screen.queryByRole('textbox', { name: 'Comment on trial-bar.png' })).not.toBeInTheDocument())
    expect(within(card).queryByRole('complementary')).not.toBeInTheDocument()
  })

  it('Grid is a contact sheet: a play badge on the video, a comment mark, and a click opens that item in Full', async () => {
    const review = reviewFixture({
      comments: [commentFixture('c1', { kind: 'evidence', ref: 'dismiss.webm' }, 'On the recording.')],
      nextCommentId: 2,
    })
    renderEvidence(`/s/${SESSION_ID}/evidence/trial-bar.png?mode=grid`, reviewResponseFixture(review))
    const grid = await screen.findByRole('list', { name: 'All evidence' })
    expect(screen.queryByRole('article')).not.toBeInTheDocument()
    expect(within(grid).getAllByRole('listitem')).toHaveLength(2)
    const video = within(grid).getByRole('button', { name: 'Open dismiss.webm' })
    expect(video.querySelector('[data-slot="play-badge"]')).not.toBeNull()
    expect(video.querySelector('[data-slot="comment-mark"]')).toHaveTextContent('1')
    expect(within(grid).getByRole('button', { name: 'Open trial-bar.png' }).querySelector('[data-slot="play-badge"]')).toBeNull()
    await userEvent.setup().click(video)
    expect(await screen.findByRole('article', { name: E2?.caption })).toBeInTheDocument()
    expect(screen.getByTestId('location')).toHaveTextContent(`/s/${SESSION_ID}/evidence/dismiss.webm`)
    expect(screen.getByTestId('location')).not.toHaveTextContent('mode=grid')
  })

  it('G flips between Grid and Full and keeps the item', async () => {
    renderEvidence(`/s/${SESSION_ID}/evidence/dismiss.webm`)
    await screen.findByRole('article', { name: E2?.caption })
    fireEvent.keyDown(window, { key: 'g' })
    await screen.findByRole('list', { name: 'All evidence' })
    expect(screen.getByTestId('location')).toHaveTextContent(`/s/${SESSION_ID}/evidence/dismiss.webm?mode=grid`)
    fireEvent.keyDown(window, { key: 'g' })
    expect(await screen.findByRole('article', { name: E2?.caption })).toBeInTheDocument()
  })

  it('the media filter narrows the rail, the grid and previous/next to one kind, and keeps it in the URL', async () => {
    renderEvidence(`/s/${SESSION_ID}/evidence/trial-bar.png`)
    await screen.findByRole('article', { name: E1?.caption })
    const toolbar = screen.getByRole('toolbar', { name: 'Evidence' })
    const user = userEvent.setup()
    // The image on show does not pass "Videos": the page moves to the first video.
    await user.click(within(toolbar).getByRole('button', { name: /^Videos/ }))
    expect(await screen.findByRole('article', { name: E2?.caption })).toBeInTheDocument()
    expect(screen.getByTestId('location')).toHaveTextContent(`/s/${SESSION_ID}/evidence/dismiss.webm?media=videos`)
    expect(within(toolbar).getByText('1 / 1')).toBeInTheDocument()
    fireEvent.keyDown(window, { key: 'g' })
    const grid = await screen.findByRole('list', { name: 'All evidence' })
    expect(within(grid).getAllByRole('listitem')).toHaveLength(1)
    expect(screen.getByTestId('location')).toHaveTextContent('media=videos')
    await user.click(within(toolbar).getByRole('button', { name: /^All/ }))
    await waitFor(() => expect(within(screen.getByRole('list', { name: 'All evidence' })).getAllByRole('listitem')).toHaveLength(2))
    expect(screen.getByTestId('location')).not.toHaveTextContent('media=')
  })

  it('shows the empty state when the evidence folder has nothing', async () => {
    mockReviewApi(reviewResponseFixture())
    render(
      <MemoryRouter initialEntries={[`/s/${SESSION_ID}/evidence`]}>
        <Routes>
          <Route
            path="/s/:id/evidence/*"
            element={
              <SessionContext.Provider value={{ sessionId: SESSION_ID, detail: { ...sessionDetailFixture, evidence: [] }, reload: () => {} }}>
                <ReviewProvider>
                  <EvidencePage />
                </ReviewProvider>
              </SessionContext.Provider>
            }
          />
        </Routes>
      </MemoryRouter>,
    )
    expect(await screen.findByRole('heading', { level: 1, name: 'Evidence' })).toBeInTheDocument()
    expect(screen.getByRole('status')).toHaveTextContent('No evidence')
    expect(screen.queryByRole('toolbar', { name: 'Evidence' })).not.toBeInTheDocument()
  })
})
