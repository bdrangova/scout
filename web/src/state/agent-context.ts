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
  /** My replies on a PR-review finding with the agent's answers, oldest first. */
  threadForFinding: (findingId: string) => AgentThreadItem[]
  request: (kind: AgentRequestKind, comment: string, text?: string) => Promise<void>
  /** Reply to a PR-review finding; the agent answers and may revise its suggested comment. */
  replyOnFinding: (findingId: string, text: string) => Promise<void>
  /** The prompt that starts (or resumes) the listening loop for this session. */
  resume: string
  /** "Ask agent" on comments: off in a PR review, where the agent only answers replies on its findings. */
  onComments: boolean
  cancel: (requestId: string) => Promise<void>
}

export const AgentContext = createContext<AgentValue | null>(null)

/** Null outside a session (and in tests that render a page without one): then no agent actions show. */
export function useAgent(): AgentValue | null {
  return useContext(AgentContext)
}

/** The prompt that starts (or resumes) the listening loop in Claude Code: a PR review listens through its own skill. */
export function resumePrompt(sessionId: string, kind: 'pr-review' | 'other' = 'other'): string {
  return kind === 'pr-review' ? `/scout-pr-review --listen ${sessionId}` : `/scout-apply-review ${sessionId} --listen`
}
