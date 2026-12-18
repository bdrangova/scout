import type { PrPostPlan } from '@scout/shared'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { PrPostPanel } from './PrPostPanel'

const apiPost = vi.fn()
vi.mock('@/lib/api', async (orig) => ({ ...(await orig<typeof import('@/lib/api')>()), apiGet: vi.fn(async () => ({ review: { updatedAt: 'u1' } })), apiPost: (...args: unknown[]) => apiPost(...args) }))
vi.mock('@/lib/session-context', () => ({ useSessionContext: () => ({ sessionId: 's1' }) }))
vi.mock('@/state/review-context', () => ({ useReview: () => ({ flushSave: async () => true }) }))
vi.mock('@/components/prreview/pr-review-context', () => ({ useCurrentPrReport: () => ({ report: { id: 'r' }, detail: { tree: { fingerprint: 'fp' } } }) }))

const at = '2026-12-18T10:00:00.000Z'
const plan = (ownPr: boolean | null = false): PrPostPlan => ({
  pr: { repository: 'acme/app', number: 7, url: 'https://github.com/acme/app/pull/7' },
  headSha: 'a'.repeat(40),
  ownPr,
  reviews: [],
  items: [
    { key: 'proposal:f1', source: 'proposal', id: 'f1', title: 'Declined payment', body: 'Declined payments upgrade.', path: 'a.ts', anchor: { side: 'new', line: 3 }, severity: 'high', placement: 'inline', thread: { commentId: 'rc1', githubId: 1, author: 'maya', url: 'u', body: 'b' }, posted: null, editedSincePost: false },
    { key: 'comment:c1', source: 'comment', id: 'c1', title: 'b.ts', body: 'Rename.', path: 'b.ts', anchor: { side: 'new', line: 40 }, placement: 'file', thread: null, posted: null, editedSincePost: false },
    { key: 'comment:c2', source: 'comment', id: 'c2', title: 'Overall feedback', body: 'Nice.', path: null, placement: 'summary', thread: null, posted: { at, url: 'u' }, editedSincePost: false },
  ],
})

beforeEach(() => apiPost.mockReset())

describe('PrPostPanel', () => {
  it('lists what will post with a tick each, and posts only the ticked ones with the verdict', async () => {
    const user = userEvent.setup()
    const onPosted = vi.fn()
    apiPost.mockResolvedValue({ review: { id: 1, url: 'u' }, posted: [{ key: 'proposal:f1', placement: 'reply', url: 'u' }], movedToFile: [], failed: [], skipped: [] })
    render(<PrPostPanel plan={plan()} onPosted={onPosted} />)
    await user.click(screen.getByRole('button', { name: 'Request changes' }))
    expect(screen.getByRole('button', { name: 'Post to GitHub…' })).toBeDisabled()
    await user.type(screen.getByRole('textbox', { name: 'Review summary' }), 'Fix the payment.')
    await user.click(screen.getByRole('button', { name: 'Post to GitHub…' }))
    const list = screen.getByRole('list', { name: 'What will post' })
    expect(within(list).getByText("Reply in @maya's thread")).toBeInTheDocument()
    expect(within(list).getByText(/File comment on b\.ts/)).toBeInTheDocument()
    expect(within(list).getByText('posted')).toBeInTheDocument()
    await user.click(within(list).getByRole('checkbox', { name: 'Post b.ts' }))
    await user.click(screen.getByRole('button', { name: 'Post request changes with 1 comment' }))
    expect(apiPost).toHaveBeenCalledWith('/sessions/s1/pr-review/post', expect.objectContaining({ event: 'request-changes', summary: 'Fix the payment.', items: ['proposal:f1'], replyInThread: ['proposal:f1'], treeFingerprint: 'fp', reviewUpdatedAt: 'u1' }))
    expect(onPosted).toHaveBeenCalled()
  })

  it('offers only Comment on my own PR', () => {
    render(<PrPostPanel plan={plan(true)} onPosted={vi.fn()} />)
    expect(screen.getByRole('button', { name: 'Approve' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Comment' })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByText(/your own PR/)).toBeInTheDocument()
  })
})
