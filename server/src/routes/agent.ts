import path from 'node:path'
import { Router } from 'express'
import { AGENT_REQUESTS_FILE, AGENT_STATE_FILE, AgentRequestsSchema, AgentStateSchema, CreateAgentRequestSchema, openAgentRequests } from '@scout/shared'
import type { AgentRequest, AgentRequests, AgentState, AgentView } from '@scout/shared'
import { badRequest, conflict, formatZodError, notFound } from '../errors.ts'
import { readTextIfExists, writeFileAtomic } from '../store/fs.ts'
import { KeyedLock } from '../store/lock.ts'
import type { Store } from '../store/index.ts'
import { readReview } from '../store/review.ts'
import { readReport } from '@scout/shared/pr-review/report'

/** A missing or unreadable file reads as none: these files are a convenience channel, never a reason to break the page. */
async function readJson<T>(file: string, parse: (value: unknown) => T): Promise<T | null> {
  const text = await readTextIfExists(file)
  if (text === null) return null
  try {
    return parse(JSON.parse(text))
  } catch {
    return null
  }
}

export async function readAgentRequests(dir: string, sessionId: string): Promise<AgentRequests | null> {
  const value = await readJson(path.join(dir, AGENT_REQUESTS_FILE), (v) => AgentRequestsSchema.parse(v))
  return value?.sessionId === sessionId ? value : null
}

export async function readAgentState(dir: string, sessionId: string): Promise<AgentState | null> {
  const value = await readJson(path.join(dir, AGENT_STATE_FILE), (v) => AgentStateSchema.parse(v))
  return value?.sessionId === sessionId ? value : null
}

/**
 * The page's side of the agent line: `GET /sessions/:id/agent` (requests, presence and answers), `POST .../agent/requests` (ask, explain,
 * rephrase on one of my comments, or a reply to a PR-review finding) and `POST .../agent/requests/:rid/cancel`. Only the server writes `agent-requests.json`; the watcher's
 * `agent.updated` tells the page about either file.
 */
export function agentRouter(store: Store, now: () => Date = () => new Date()): Router {
  const router = Router()
  const lock = new KeyedLock()

  router.get('/sessions/:id/agent', async (req, res) => {
    const session = await store.loadSession(req.params.id)
    const [requests, state] = await Promise.all([readAgentRequests(session.dir, session.id), readAgentState(session.dir, session.id)])
    const view: AgentView = { requests: requests?.requests ?? [], state }
    res.json(view)
  })

  router.post('/sessions/:id/agent/requests', async (req, res) => {
    const body = CreateAgentRequestSchema.safeParse(req.body ?? {})
    if (!body.success) throw badRequest(formatZodError(body.error))
    const session = await store.loadSession(req.params.id)
    if (body.data.finding !== undefined) {
      const report = await readReport(session.dir).catch(() => null)
      if (!report?.findings.some((finding) => finding.id === body.data.finding)) throw notFound(`no finding ${body.data.finding}`)
    } else {
      const review = await readReview(session.dir, session.id)
      if (!review?.comments.some((comment) => comment.id === body.data.comment)) throw notFound(`no comment ${body.data.comment}`)
    }
    if ((body.data.kind === 'ask' || body.data.kind === 'finding') && body.data.text.trim() === '') throw badRequest(body.data.kind === 'ask' ? 'a question needs text' : 'a reply needs text')
    const request = await lock.run(session.id, async () => {
      const current = (await readAgentRequests(session.dir, session.id)) ?? { sessionId: session.id, requests: [] }
      const state = await readAgentState(session.dir, session.id)
      // One open request of a kind per comment: a second click is the same question.
      const same = openAgentRequests(current, state).find((r) => r.comment !== undefined && r.comment === body.data.comment && r.kind === body.data.kind && body.data.kind !== 'ask')
      if (same) return same
      const next = Math.max(0, ...current.requests.map((r) => Number(r.id.slice(1)))) + 1
      const about = body.data.finding !== undefined ? { finding: body.data.finding } : { comment: body.data.comment }
      const created: AgentRequest = { id: `q${next}`, kind: body.data.kind, ...about, text: body.data.text.trim(), at: now().toISOString(), cancelledAt: null }
      await writeFileAtomic(path.join(session.dir, AGENT_REQUESTS_FILE), `${JSON.stringify({ ...current, requests: [...current.requests, created] }, null, 2)}\n`)
      return created
    })
    res.status(201).json(request)
  })

  router.post('/sessions/:id/agent/requests/:rid/cancel', async (req, res) => {
    const session = await store.loadSession(req.params.id)
    const updated = await lock.run(session.id, async () => {
      const current = await readAgentRequests(session.dir, session.id)
      const found = current?.requests.find((r) => r.id === req.params.rid)
      if (!current || !found) throw notFound(`no request ${req.params.rid}`)
      const state = await readAgentState(session.dir, session.id)
      if (state?.answers[found.id] !== undefined) throw conflict('already answered', 'answered')
      if (found.cancelledAt !== null) return found
      const cancelled = { ...found, cancelledAt: now().toISOString() }
      await writeFileAtomic(path.join(session.dir, AGENT_REQUESTS_FILE), `${JSON.stringify({ ...current, requests: current.requests.map((r) => (r.id === found.id ? cancelled : r)) }, null, 2)}\n`)
      return cancelled
    })
    res.json(updated)
  })

  return router
}
