import type { PrFinding } from '@scout/shared'
import { Bot, Loader2, Undo2, X } from 'lucide-react'
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { useAgent } from '@/state/agent-context'
import type { ProposalState } from './useProposal'

/**
 * Under a finding's suggested comment: talk to Claude about it. Each reply goes to the listening agent, its answer shows here, and a
 * revised suggestion goes into the wording at once (FindingRevisions applies it), with Undo. Outside a session with an agent line: nothing.
 */
export function FindingThread({ finding, state }: { finding: PrFinding; state: ProposalState }) {
  const agent = useAgent()
  const [text, setText] = useState('')
  if (agent === null) return null
  const thread = agent.threadForFinding(finding.id)
  const revisions = state.proposal.revisions ?? []

  function send() {
    const body = text.trim()
    if (body === '' || agent === null) return
    void agent.replyOnFinding(finding.id, body)
    setText('')
  }

  return (
    <div className="flex flex-col gap-1.5" data-finding-thread={finding.id}>
      {thread.length > 0 && (
        <ul className="m-0 flex list-none flex-col gap-1.5 p-0" aria-label={`Conversation with Claude about ${finding.id}`}>
          {thread.map(({ request, answer }) => {
            const revision = revisions.find((r) => r.request === request.id)
            const latest = revisions.filter((r) => !r.undone).at(-1)?.request === request.id
            return (
              <li key={request.id} className="flex flex-col gap-1 rounded-md bg-paper-2 px-2.5 py-1.5 text-xs" aria-label={`Reply ${request.id}`}>
                <p className="m-0 whitespace-pre-wrap"><span className="font-semibold text-ink-muted">You: </span>{request.text}</p>
                {answer ? (
                  <>
                    <p className="m-0 flex gap-1.5 whitespace-pre-wrap">
                      <Bot aria-hidden className="mt-px size-3.5 shrink-0 text-info-bd" />
                      <span>{answer.text}</span>
                    </p>
                    {answer.wording !== undefined && (
                      <p className="m-0 flex items-center gap-2 text-ink-muted">
                        {revision?.undone ? 'You undid this change to the suggested comment.' : 'Claude updated the suggested comment.'}
                        {revision && !revision.undone && latest && (
                          <Button size="sm" variant="ghost" className="h-6 px-2 text-xs" onClick={() => state.update({ body: revision.previous, verdict: 'none', revisions: revisions.map((r) => (r === revision ? { ...r, undone: true } : r)) })}>
                            <Undo2 aria-hidden />
                            Undo
                          </Button>
                        )}
                      </p>
                    )}
                  </>
                ) : (
                  <p className="m-0 flex items-center gap-1.5 text-ink-muted">
                    <Loader2 aria-hidden className="size-3.5 animate-spin" />
                    {agent.presence === 'away' ? 'Waiting: Claude is not listening yet.' : 'Claude is on it…'}
                    <Button size="sm" variant="ghost" className="ml-auto h-6 px-2 text-xs" onClick={() => void agent.cancel(request.id)}>
                      <X aria-hidden />
                      Cancel
                    </Button>
                  </p>
                )}
              </li>
            )
          })}
        </ul>
      )}
      <Textarea
        value={text}
        onChange={(event) => setText(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === 'Enter' && (event.metaKey || event.ctrlKey)) {
            event.preventDefault()
            send()
          }
        }}
        rows={2}
        aria-label={`Reply to Claude about ${finding.id}`}
        placeholder="Reply to Claude about this finding: push back, ask, or say how to change the comment…"
        className="min-h-12 text-[13px]"
      />
      <div className="flex items-center gap-2">
        <Button size="sm" disabled={text.trim() === ''} onClick={send}>Send to Claude</Button>
        <span className="text-[11px] text-ink-muted">⌘↵ · Stays in Scout; never posted to GitHub.</span>
      </div>
    </div>
  )
}
