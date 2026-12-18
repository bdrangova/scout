import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { describe, it, expect, vi } from 'vitest'
import { mergeComments } from '@scout/shared'
import { makePrReport } from '@scout/shared/testing/pr-review'
import { makeReview, makeTree, makeManifest } from '@scout/shared/testing/fixtures'
import { sessionDetailFixture, SESSION_ID } from '@/test/fixtures'
import { LoadedReviewProvider } from '@/state/ReviewProvider'
import { useReview } from '@/state/review-context'
import { AgentContext, type AgentThreadItem, type AgentValue } from '@/state/agent-context'
import { ProposalCard } from './ProposalCard'
import { PrReviewProvider } from './PrReviewProvider'

vi.mock('@/state/useAutosave', () => ({ useAutosave: () => ({ status: 'idle', flush: async () => true }) }))
const tree = makeTree({ dirty: false })
const report = makePrReport(tree)
function State() {
  const { state } = useReview()
  return <output aria-label="Review state">{JSON.stringify(state)}</output>
}
function renderProposal(stale = false, agent: AgentValue | null = null) {
  const review = makeReview()
  const detail = { ...sessionDetailFixture, manifest: makeManifest({ kind: 'pr-review' }), tree: stale ? { ...tree, headSha: 'd'.repeat(40) } : tree, prReview: report }
  const page = <PrReviewProvider detail={detail}><ProposalCard finding={report.findings[0]!} /><State /></PrReviewProvider>
  return render(<MemoryRouter><LoadedReviewProvider sessionId={SESSION_ID} items={tree.files} itemKind="file" response={{ review, resolutions: null, comments: mergeComments(review, null) }} reload={() => {}}>{agent ? <AgentContext.Provider value={agent}>{page}</AgentContext.Provider> : page}</LoadedReviewProvider></MemoryRouter>)
}
const AT = '2026-12-18T10:00:00.000Z'
function agentWith(thread: AgentThreadItem[]): AgentValue {
  return { sessionId: SESSION_ID, presence: 'listening', state: { sessionId: SESSION_ID, listeningAt: AT, working: null, client: null, seenSentAt: null, answers: Object.fromEntries(thread.flatMap((t) => (t.answer ? [[t.request.id, t.answer]] : []))) }, openCount: 0, threadFor: () => [], threadForFinding: (id) => (id === 'f1' ? thread : []), request: vi.fn(async () => undefined), replyOnFinding: vi.fn(async () => undefined), cancel: vi.fn(async () => undefined), resume: '/scout-pr-review --listen s', onComments: false }
}
const state = () => JSON.parse(screen.getByLabelText('Review state').textContent!)
describe('generated proposal review', () => {
  it('approves independently, clears approval after edits, and rejects', async () => {
    renderProposal(); const user = userEvent.setup()
    const card = screen.getByRole('region', { name: /Suggested comment/ })
    await user.click(within(card).getByRole('button', { name: 'Approve comment' }))
    expect(state().review.prProposals.f1.verdict).toBe('approved')
    expect(state().review.files).toEqual({})
    expect(state().atEnd).toBe(false)
    const editor = within(card).getByRole('textbox', { name: 'Recommended comment for f1' })
    await user.clear(editor); await user.type(editor, 'My edited wording')
    expect(state().review.prProposals.f1).toMatchObject({ verdict: 'none', body: 'My edited wording' })
    await user.click(within(card).getByRole('button', { name: 'Approve comment' }))
    expect(state().review.prProposals.f1.verdict).toBe('approved')
    expect(state().review.comments).toEqual([])
    await user.click(within(card).getByRole('button', { name: 'Reject comment' }))
    expect(state().review.prProposals.f1.verdict).toBe('rejected')
  })
  it('sends a reply to Claude and shows its answer under the finding', async () => {
    const agent = agentWith([{ request: { id: 'q1', kind: 'finding', finding: 'f1', text: 'Is this real?', at: AT, cancelledAt: null }, answer: { text: 'Yes, reproduced twice.', at: AT }, open: false }])
    renderProposal(false, agent); const user = userEvent.setup()
    const thread = screen.getByRole('list', { name: 'Conversation with Claude about f1' })
    expect(thread).toHaveTextContent('Is this real?')
    expect(thread).toHaveTextContent('Yes, reproduced twice.')
    await user.type(screen.getByRole('textbox', { name: 'Reply to Claude about f1' }), 'Make it shorter')
    await user.click(screen.getByRole('button', { name: 'Send to Claude' }))
    expect(agent.replyOnFinding).toHaveBeenCalledWith('f1', 'Make it shorter')
    expect(screen.getByRole('textbox', { name: 'Reply to Claude about f1' })).toHaveValue('')
  })
  it('puts a revised wording in at once, clears the approval, and undoes it once', async () => {
    const agent = agentWith([{ request: { id: 'q1', kind: 'finding', finding: 'f1', text: 'Shorter', at: AT, cancelledAt: null }, answer: { text: 'Done.', wording: 'Short wording.', at: AT }, open: false }])
    renderProposal(false, agent); const user = userEvent.setup()
    expect(await screen.findByRole('textbox', { name: 'Recommended comment for f1' })).toHaveValue('Short wording.')
    expect(state().review.prProposals.f1).toMatchObject({ verdict: 'none', revisions: [{ request: 'q1', previous: report.findings[0]!.body }] })
    expect(screen.getByText('Claude updated the suggested comment.')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Undo' }))
    expect(screen.getByRole('textbox', { name: 'Recommended comment for f1' })).toHaveValue(report.findings[0]!.body)
    // Undone stays undone: the same answer is not put back.
    expect(state().review.prProposals.f1.revisions).toEqual([{ request: 'q1', previous: report.findings[0]!.body, undone: true }])
    expect(screen.queryByRole('button', { name: 'Undo' })).not.toBeInTheDocument()
  })
  it('cannot approve empty text or a stale report', async () => {
    const view = renderProposal(); const user = userEvent.setup()
    await user.clear(screen.getByRole('textbox', { name: 'Recommended comment for f1' }))
    expect(screen.getByRole('button', { name: 'Approve comment' })).toBeDisabled()
    view.unmount(); renderProposal(true)
    expect(screen.getByRole('button', { name: 'Approve comment' })).toBeDisabled()
    expect(screen.getByText(/Refresh before approving/)).toBeInTheDocument()
  })
})
