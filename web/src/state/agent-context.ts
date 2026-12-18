import type { AgentAnswer, AgentPresence, AgentRequest, AgentRequestKind, AgentState } from '@scout/shared'
import { createContext, useContext } from 'react'

/** One request with its answer, for a comment's thread. */
export interface AgentThreadItem {
  request: AgentRequest
  answer: AgentAnswer | null
  /** Waiting for the agent: not answered, not cancelled. */
  open: boolean
}

/** The live line to a listening agent (see shared/src/schemas/agent.ts): presence, the requests per comment, and asking. */
export interface AgentValue {
  sessionId: string
  presence: AgentPresence
  state: AgentState | null
  /** Requests still waiting for the agent; Send stays off while there are any. */
  openCount: number
  threadFor: (commentId: string) => AgentThreadItem[]
  request: (kind: AgentRequestKind, comment: string, text?: string) => Promise<void>
  cancel: (requestId: string) => Promise<void>
}

export const AgentContext = createContext<AgentValue | null>(null)

/** Null outside a session (and in tests that render a page without one): then no agent actions show. */
export function useAgent(): AgentValue | null {
  return useContext(AgentContext)
}

/** The prompt that starts (or resumes) the listening loop in Claude Code. */
export function resumePrompt(sessionId: string): string {
  return `/scout-apply-review ${sessionId} --listen`
}
