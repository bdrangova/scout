import { agentPresence, openAgentRequests, type AgentRequestKind, type AgentView } from '@scout/shared'
import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { toast } from 'sonner'
import { apiGet, apiPost } from '@/lib/api'
import { useAsync } from '@/lib/hooks'
import { useStoreEvents } from '@/lib/useStoreEvents'
import { AgentContext, resumePrompt, type AgentThreadItem, type AgentValue } from './agent-context'

/** Presence fades on its own (a stale heartbeat): re-derive it this often. */
const PRESENCE_TICK_MS = 15_000

const agentPath = (sessionId: string) => `/sessions/${encodeURIComponent(sessionId)}/agent`

/**
 * Loads `GET /api/sessions/:id/agent` and refetches it on the session's `agent.updated` (a new request, an answer, a heartbeat).
 * A failed load reads as no agent: the line is an extra, it never blocks the review.
 */
export function AgentProvider({ sessionId, kind = 'other', children }: { sessionId: string; kind?: 'pr-review' | 'other'; children: ReactNode }) {
  const { data, reload } = useAsync(`agent:${sessionId}`, () => apiGet<AgentView>(agentPath(sessionId)))
  useStoreEvents({
    'agent.updated': (event) => {
      if (event.sessionId === sessionId) reload()
    },
  })
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), PRESENCE_TICK_MS)
    return () => window.clearInterval(timer)
  }, [])

  const request = useCallback(
    async (kind: AgentRequestKind, comment: string, text = '') => {
      try {
        await apiPost(`${agentPath(sessionId)}/requests`, { kind, comment, text })
        reload()
      } catch (err) {
        toast.error("Couldn't ask the agent", { description: err instanceof Error ? err.message : String(err) })
      }
    },
    [sessionId, reload],
  )
  const replyOnFinding = useCallback(
    async (finding: string, text: string) => {
      try {
        await apiPost(`${agentPath(sessionId)}/requests`, { kind: 'finding', finding, text })
        reload()
      } catch (err) {
        toast.error("Couldn't send the reply to Claude", { description: err instanceof Error ? err.message : String(err) })
      }
    },
    [sessionId, reload],
  )
  const cancel = useCallback(
    async (requestId: string) => {
      try {
        await apiPost(`${agentPath(sessionId)}/requests/${encodeURIComponent(requestId)}/cancel`)
      } catch {
        // Answered in the meantime: the reload shows the answer.
      }
      reload()
    },
    [sessionId, reload],
  )

  const value = useMemo<AgentValue>(() => {
    const requests = data?.requests ?? []
    const state = data?.state ?? null
    const open = new Set(openAgentRequests({ sessionId, requests }, state).map((r) => r.id))
    const shown = (match: (r: (typeof requests)[number]) => boolean): AgentThreadItem[] =>
      requests
        .filter((r) => match(r) && (r.cancelledAt === null || state?.answers[r.id] !== undefined))
        .map((r) => ({ request: r, answer: state?.answers[r.id] ?? null, open: open.has(r.id) }))
    const threadFor = (commentId: string) => shown((r) => r.comment === commentId)
    const threadForFinding = (findingId: string) => shown((r) => r.finding === findingId)
    return { sessionId, presence: agentPresence(state, now), state, openCount: open.size, threadFor, threadForFinding, request, replyOnFinding, cancel, resume: resumePrompt(sessionId, kind), onComments: kind !== 'pr-review' }
  }, [data, sessionId, now, request, replyOnFinding, cancel, kind])

  return <AgentContext.Provider value={value}>{children}</AgentContext.Provider>
}
