// The live line between the dashboard and a listening agent. Two files, one writer each:
// - `review/agent-requests.json`: written only by the server, for the page (ask, explain, rephrase, cancel).
// - `review/agent.json`: written only by the CLI (`scout listen`, `scout answer`): presence and answers.
// The agent waits with `scout listen <id>` (a background command that exits on the next request), answers with
// `scout answer`, then waits again. A request is open until it has an answer or is cancelled; an open request
// the agent took but never answered is handed out again by the next `scout listen`.
import { z } from 'zod'
import { COMMENT_ID_RE, SESSION_ID_RE } from '../constants.ts'

const isoDate = z.iso.datetime({ offset: true })

export const AGENT_REQUESTS_FILE = 'review/agent-requests.json'
export const AGENT_STATE_FILE = 'review/agent.json'
export const AGENT_REQUEST_ID_RE = /^q[1-9]\d*$/

/** How long a `scout listen` heartbeat counts as listening. The command writes one every `AGENT_HEARTBEAT_MS`. */
export const AGENT_HEARTBEAT_MS = 20_000
export const AGENT_LISTENING_MS = 60_000

/**
 * - `ask`: a question about the comment (`text` is the question).
 * - `explain`: explain the agent's reply on the comment more clearly.
 * - `rephrase`: suggest better wording for my comment; the page offers it in place of the comment until it is sent.
 * - `finding`: my reply to one of the agent's PR-review findings (`text`); the agent answers and may revise the suggested comment.
 */
export const AgentRequestKindSchema = z.enum(['ask', 'explain', 'rephrase', 'finding'])
export type AgentRequestKind = z.infer<typeof AgentRequestKindSchema>

export const AgentRequestSchema = z.object({
  id: z.string().regex(AGENT_REQUEST_ID_RE),
  kind: AgentRequestKindSchema,
  /** The review comment the request is about (every kind but `finding`). */
  comment: z.string().regex(COMMENT_ID_RE).optional(),
  /** The PR-review finding a `finding` request is about. */
  finding: z.string().min(1).max(200).optional(),
  /** The question for `ask`, my message for `finding`; empty for the others. */
  text: z.string(),
  at: isoDate,
  cancelledAt: isoDate.nullable(),
})
export type AgentRequest = z.infer<typeof AgentRequestSchema>

export const AgentRequestsSchema = z.object({
  sessionId: z.string().regex(SESSION_ID_RE),
  requests: z.array(AgentRequestSchema),
})
export type AgentRequests = z.infer<typeof AgentRequestsSchema>

export const AgentAnswerSchema = z.object({
  /** The answer, shown in the comment's thread. For `rephrase`, the suggested wording itself. */
  text: z.string(),
  /** For `finding`: the revised suggested comment, which the page puts in place of the current wording (with Undo). */
  wording: z.string().optional(),
  at: isoDate,
})
export type AgentAnswer = z.infer<typeof AgentAnswerSchema>

/** Which client the listening agent runs in, from `CLAUDE_CODE_ENTRYPOINT` (null when unknown). */
export const AgentClientSchema = z.enum(['desktop', 'cli', 'ide', 'other'])
export type AgentClient = z.infer<typeof AgentClientSchema>

export const AgentStateSchema = z.object({
  sessionId: z.string().regex(SESSION_ID_RE),
  /** Last heartbeat of a waiting `scout listen`; null once it handed out a request (or never ran). */
  listeningAt: isoDate.nullable(),
  /** What the agent took and has not finished, and since when: a request id, or `send` for a Submit it is applying (until it listens again). */
  working: z.object({ request: z.union([z.string().regex(AGENT_REQUEST_ID_RE), z.literal('send')]), since: isoDate }).nullable(),
  client: AgentClientSchema.nullable(),
  /** The last Submit (`review.sent.at`) `scout listen` handed to the agent; a newer one wakes it too. */
  seenSentAt: isoDate.nullable().default(null),
  answers: z.record(z.string().regex(AGENT_REQUEST_ID_RE), AgentAnswerSchema),
})
export type AgentState = z.infer<typeof AgentStateSchema>

export type AgentPresence = 'listening' | 'working' | 'away'

/** Listening while the heartbeat is fresh, working while a taken request is unanswered (for up to half an hour), away otherwise. */
export function agentPresence(state: AgentState | null, now: number): AgentPresence {
  if (state === null) return 'away'
  if (state.working !== null && (state.working.request === 'send' || state.answers[state.working.request] === undefined) && now - Date.parse(state.working.since) < 30 * 60_000) return 'working'
  if (state.listeningAt !== null && now - Date.parse(state.listeningAt) < AGENT_LISTENING_MS) return 'listening'
  return 'away'
}

/** Requests still waiting for the agent: not answered and not cancelled, oldest first. */
export function openAgentRequests(requests: AgentRequests | null, state: AgentState | null): AgentRequest[] {
  return (requests?.requests ?? []).filter((request) => request.cancelledAt === null && state?.answers[request.id] === undefined)
}

/** `GET /sessions/:id/agent`. */
export const AgentViewSchema = z.object({
  requests: z.array(AgentRequestSchema),
  state: AgentStateSchema.nullable(),
})
export type AgentView = z.infer<typeof AgentViewSchema>

/** `POST /sessions/:id/agent/requests`. */
export const CreateAgentRequestSchema = z
  .object({
    kind: AgentRequestKindSchema,
    comment: z.string().regex(COMMENT_ID_RE).optional(),
    finding: z.string().min(1).max(200).optional(),
    text: z.string().max(4000).default(''),
  })
  .refine((r) => (r.kind === 'finding' ? r.finding !== undefined && r.comment === undefined : r.comment !== undefined && r.finding === undefined), 'a finding request names a finding; every other request names a comment')
export type CreateAgentRequest = z.infer<typeof CreateAgentRequestSchema>
