import type { AgentRequest, CommentWithStatus } from '@scout/shared'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { AgentContext, type AgentThreadItem, type AgentValue } from '@/state/agent-context'
import { CommentList } from './CommentList'

const at = '2026-12-18T10:00:00.000Z'
const comment: CommentWithStatus = { id: 'c1', target: { kind: 'file', ref: 'src/a.ts' }, body: 'why a map', createdAt: at, updatedAt: at, sentAt: null, resolvedAt: null, reopenedAt: null, timestampSec: null, status: 'open', resolution: { status: 'open', note: 'Lookups are O(1).', at, files: [] } } as CommentWithStatus
const req = (id: string, kind: AgentRequest['kind'], text = ''): AgentRequest => ({ id, kind, comment: 'c1', text, at, cancelledAt: null })

function renderList(thread: AgentThreadItem[], overrides: Partial<AgentValue> = {}) {
  const value: AgentValue = { sessionId: 's', presence: 'listening', state: null, openCount: thread.filter((t) => t.open).length, threadFor: () => thread, threadForFinding: () => [], request: vi.fn(async () => undefined), replyOnFinding: vi.fn(async () => undefined), cancel: vi.fn(async () => undefined), resume: '/scout-apply-review s --listen', onComments: true, ...overrides }
  const onEdit = vi.fn()
  render(
    <AgentContext.Provider value={value}>
      <CommentList comments={[comment]} onEdit={onEdit} onDelete={vi.fn()} onResolve={vi.fn()} onReopen={vi.fn()} />
    </AgentContext.Provider>,
  )
  return { value, onEdit }
}

describe('AgentLine', () => {
  it('asks for a clearer explanation, a rephrase, or a question from the comment', async () => {
    const user = userEvent.setup()
    const { value } = renderList([])
    await user.click(screen.getByRole('button', { name: 'Ask agent about c1' }))
    await user.click(await screen.findByRole('menuitem', { name: 'Explain clearer' }))
    expect(value.request).toHaveBeenCalledWith('explain', 'c1')
    await user.click(screen.getByRole('button', { name: 'Ask agent about c1' }))
    await user.click(await screen.findByRole('menuitem', { name: 'Ask a question…' }))
    await user.type(screen.getByRole('textbox', { name: 'Question for the agent about c1' }), 'Is it faster?')
    await user.click(screen.getByRole('button', { name: 'Ask' }))
    expect(value.request).toHaveBeenCalledWith('ask', 'c1', 'Is it faster?')
  })

  it('shows a waiting request with Cancel, and an answered rephrase offers its wording for my unsent comment', async () => {
    const user = userEvent.setup()
    const { value, onEdit } = renderList([
      { request: req('q1', 'ask', 'Is it faster?'), answer: null, open: true },
      { request: req('q2', 'rephrase'), answer: { text: 'Why a map rather than an array?', at }, open: false },
    ])
    const waiting = screen.getByRole('listitem', { name: 'Agent request q1' })
    expect(waiting).toHaveTextContent('Waiting for the agent')
    await user.click(within(waiting).getByRole('button', { name: 'Cancel' }))
    expect(value.cancel).toHaveBeenCalledWith('q1')
    const answered = screen.getByRole('listitem', { name: 'Agent request q2' })
    expect(answered).toHaveTextContent('Why a map rather than an array?')
    await user.click(within(answered).getByRole('button', { name: 'Use this wording' }))
    expect(onEdit).toHaveBeenCalledWith('c1', 'Why a map rather than an array?')
  })
})
