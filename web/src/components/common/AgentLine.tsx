import type { AgentRequestKind, CommentWithStatus } from '@scout/shared'
import { Bot, ChevronDown, Loader2, X } from 'lucide-react'
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Menu, MenuContent, MenuItem, MenuTrigger } from '@/components/ui/menu'
import { Textarea } from '@/components/ui/textarea'
import { useAgent, type AgentThreadItem } from '@/state/agent-context'

const KIND_LABEL: Record<AgentRequestKind, string> = { ask: 'You asked', explain: 'Explain clearer', rephrase: 'Rephrase my comment', finding: 'You' }

function ThreadItem({ item, comment, onUseWording, onCancel }: { item: AgentThreadItem; comment: CommentWithStatus; onUseWording?: (text: string) => void; onCancel: () => void }) {
  const { request, answer, open } = item
  // A rephrase replaces my comment only on request, and only while the comment is unsent.
  const canUse = request.kind === 'rephrase' && answer !== null && onUseWording !== undefined && comment.sentAt === null && answer.text.trim() !== comment.body.trim()
  return (
    <li className="flex flex-col gap-1 rounded-md bg-paper-2 px-2.5 py-1.5 text-xs" aria-label={`Agent request ${request.id}`} data-open={open || undefined}>
      <p className="m-0 font-semibold text-ink-muted">
        {KIND_LABEL[request.kind]}
        {request.text && <span className="font-normal text-ink">: {request.text}</span>}
      </p>
      {answer ? (
        <p className="m-0 flex gap-1.5 whitespace-pre-wrap">
          <Bot aria-hidden className="mt-px size-3.5 shrink-0 text-info-bd" />
          <span>{answer.text}</span>
        </p>
      ) : (
        <p className="m-0 flex items-center gap-1.5 text-ink-muted">
          <Loader2 aria-hidden className="size-3.5 animate-spin" />
          Waiting for the agent…
          <Button size="sm" variant="ghost" className="ml-auto h-6 px-2 text-xs" onClick={onCancel}>
            <X aria-hidden />
            Cancel
          </Button>
        </p>
      )}
      {canUse && (
        <Button size="sm" className="h-6 self-start px-2 text-xs" onClick={() => onUseWording?.(answer.text)}>
          Use this wording
        </Button>
      )}
    </li>
  )
}

/**
 * Under a comment: "Ask agent" (a question, a clearer explanation of the agent's reply, better wording for my comment) and the thread of
 * those requests with the agent's answers, live. Shows nothing outside a session with an agent line.
 */
export function AgentLine({ comment, onUseWording }: { comment: CommentWithStatus; onUseWording?: (text: string) => void }) {
  const agent = useAgent()
  const [asking, setAsking] = useState(false)
  const [question, setQuestion] = useState('')
  if (agent === null || !agent.onComments) return null
  const thread = agent.threadFor(comment.id)
  const hasReply = comment.resolution !== null && comment.resolution.note.trim() !== ''
  const canRephrase = onUseWording !== undefined && comment.sentAt === null

  function send() {
    const text = question.trim()
    if (text === '' || agent === null) return
    void agent.request('ask', comment.id, text)
    setQuestion('')
    setAsking(false)
  }

  return (
    <div className="flex flex-col gap-1.5">
      {thread.length > 0 && (
        <ul className="m-0 flex list-none flex-col gap-1 p-0" aria-label={`Agent thread on ${comment.id}`}>
          {thread.map((item) => (
            <ThreadItem key={item.request.id} item={item} comment={comment} {...(onUseWording ? { onUseWording } : {})} onCancel={() => void agent.cancel(item.request.id)} />
          ))}
        </ul>
      )}
      {asking ? (
        <div className="flex flex-col gap-1.5">
          <Textarea
            value={question}
            onChange={(event) => setQuestion(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter' && (event.metaKey || event.ctrlKey)) send()
              if (event.key === 'Escape') setAsking(false)
            }}
            rows={2}
            autoFocus
            aria-label={`Question for the agent about ${comment.id}`}
            placeholder="Ask the agent about this comment…"
            className="min-h-12 text-[13px]"
          />
          <div className="flex gap-2">
            <Button size="sm" disabled={question.trim() === ''} onClick={send}>Ask</Button>
            <Button size="sm" variant="ghost" onClick={() => setAsking(false)}>Cancel</Button>
          </div>
        </div>
      ) : (
        <Menu>
          <MenuTrigger render={<Button size="sm" variant="ghost" className="h-6 self-start px-2 text-xs text-ink-muted" aria-label={`Ask agent about ${comment.id}`} />}>
            <Bot aria-hidden />
            Ask agent
            <ChevronDown aria-hidden />
          </MenuTrigger>
          <MenuContent align="start">
            <MenuItem onClick={() => setAsking(true)}>Ask a question…</MenuItem>
            {hasReply && <MenuItem onClick={() => void agent.request('explain', comment.id)}>Explain clearer</MenuItem>}
            {canRephrase && <MenuItem onClick={() => void agent.request('rephrase', comment.id)}>Rephrase my comment</MenuItem>}
          </MenuContent>
        </Menu>
      )}
    </div>
  )
}
