import { mkdtemp, readFile, rm } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { AGENT_REQUESTS_FILE, AGENT_STATE_FILE, AgentStateSchema, agentPresence } from '@scout/shared'
import { makeComment, makeManifest, makeReview, makeTree } from '@scout/shared/testing/fixtures'
import { makePrReport } from '@scout/shared/testing/pr-review'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { sessionDir, writeJsonAtomic } from '../store.ts'
import { answer, clientOf, listen } from './agent.ts'

let home: string
const manifest = makeManifest()
const id = manifest.id
const dir = () => sessionDir(home, id)
const T = (s: number) => new Date(Date.UTC(2026, 11, 18, 10, 0, s))

beforeEach(async () => {
  home = await mkdtemp(path.join(os.tmpdir(), 'scout-agent-'))
  await writeJsonAtomic(path.join(dir(), 'manifest.json'), manifest)
  await writeJsonAtomic(path.join(dir(), 'review', 'review.json'), makeReview({ comments: [makeComment({ id: 'c1', body: 'Why a map here?' })] }))
})
afterEach(async () => {
  await rm(home, { recursive: true, force: true })
})

const request = (rid: string, kind: 'ask' | 'explain' | 'rephrase', cancelledAt: string | null = null) => ({ id: rid, kind, comment: 'c1', text: kind === 'ask' ? 'Is it faster?' : '', at: T(0).toISOString(), cancelledAt })
const writeRequests = (requests: ReturnType<typeof request>[]) => writeJsonAtomic(path.join(dir(), AGENT_REQUESTS_FILE), { sessionId: id, requests })
const readAgent = async () => AgentStateSchema.parse(JSON.parse(await readFile(path.join(dir(), AGENT_STATE_FILE), 'utf8')))

describe('scout listen / answer', () => {
  it('waits with a heartbeat, then takes the next request and prints it with the comment', async () => {
    let calls = 0
    const result = await listen({
      home,
      id,
      now: () => T(calls),
      sleep: async () => {
        calls += 1
        // The page asks while the agent waits.
        if (calls === 2) await writeRequests([request('q1', 'ask')])
        if (calls === 1) expect(agentPresence(await readAgent(), T(1).getTime())).toBe('listening')
      },
    })
    expect(result && 'request' in result ? result.request.id : null).toBe('q1')
    expect(result?.text).toContain('Is it faster?')
    expect(result?.text).toContain('> Why a map here?')
    const state = await readAgent()
    expect(state.working?.request).toBe('q1')
    expect(agentPresence(state, T(3).getTime())).toBe('working')
  })

  it('hands an unanswered taken request out again, skips cancelled ones, and frees the agent once answered', async () => {
    await writeRequests([request('q1', 'explain', T(0).toISOString()), request('q2', 'rephrase')])
    const first = await listen({ home, id, now: () => T(1), sleep: async () => undefined })
    expect(first && 'request' in first ? first.request.id : null).toBe('q2')
    const again = await listen({ home, id, now: () => T(2), sleep: async () => undefined })
    expect(again && 'request' in again ? again.redelivered : null).toBe(true)
    await answer({ home, id, request: 'q2', text: 'A map keeps lookups constant.', now: T(3) })
    const state = await readAgent()
    expect(state.working).toBeNull()
    expect(state.answers['q2']?.text).toBe('A map keeps lookups constant.')
    const none = await listen({ home, id, now: () => T(4), sleep: async () => undefined, timeoutMs: 0 })
    expect(none).toBeNull()
  })

  it('wakes on a new Send, not on the one before it started listening', async () => {
    await writeJsonAtomic(path.join(dir(), 'review', 'review.json'), makeReview({ comments: [makeComment()], sent: { at: T(0).toISOString(), decision: 'request-changes' } }))
    let calls = 0
    const result = await listen({
      home,
      id,
      now: () => T(10 + calls),
      sleep: async () => {
        calls += 1
        if (calls === 1) await writeJsonAtomic(path.join(dir(), 'review', 'review.json'), makeReview({ comments: [makeComment()], sent: { at: T(5).toISOString(), decision: 'approve' } }))
      },
    })
    expect(result && 'sent' in result ? result.sent : null).toBe(T(5).toISOString())
    expect(result?.text).toContain(`/scout-apply-review ${id}`)
    expect(agentPresence(await readAgent(), T(20).getTime())).toBe('working')
  })

  it('hands out a reply on a finding with the current wording and the conversation, and records a revised wording', async () => {
    const report = makePrReport(makeTree({ dirty: false }))
    const finding = report.findings[0]!
    await writeJsonAtomic(path.join(dir(), 'pr-review.json'), report)
    const reply = (rid: string, text: string, s: number) => ({ id: rid, kind: 'finding' as const, finding: finding.id, text, at: T(s).toISOString(), cancelledAt: null })
    await writeJsonAtomic(path.join(dir(), AGENT_REQUESTS_FILE), { sessionId: id, requests: [reply('q1', 'Is this real?', 0), reply('q2', 'Make it shorter', 5)] })
    await answer({ home, id, request: 'q1', text: 'Yes, reproduced.', now: T(2) })
    const result = await listen({ home, id, now: () => T(6), sleep: async () => undefined })
    expect(result && 'request' in result ? result.request.id : null).toBe('q2')
    expect(result?.text).toContain(`reply on finding ${finding.id}`)
    expect(result?.text).toContain(`> ${finding.body.split('\n')[0]}`)
    expect(result?.text).toContain('Reviewer: Is this real?')
    expect(result?.text).toContain('You: Yes, reproduced.')
    expect(result?.text).toContain('> Make it shorter')
    expect(result?.text).toContain('--wording')
    const state = await answer({ home, id, request: 'q2', text: 'Done.', wording: ' Short comment. ' })
    expect(state.answers['q2']).toMatchObject({ text: 'Done.', wording: 'Short comment.' })
    await expect(answer({ home, id, request: 'q2', text: 'x', wording: ' ' })).rejects.toThrow('new wording is empty')
  })

  it('takes --wording only on a reply to a finding', async () => {
    await writeRequests([request('q1', 'ask')])
    await expect(answer({ home, id, request: 'q1', text: 'x', wording: 'y' })).rejects.toThrow('only for a reply on a finding')
  })

  it('refuses an answer to an unknown request', async () => {
    await expect(answer({ home, id, request: 'q9', text: 'x' })).rejects.toThrow('no request q9')
  })

  it('names the client from Claude Code\'s entrypoint', () => {
    expect(clientOf('claude-desktop')).toBe('desktop')
    expect(clientOf('cli')).toBe('cli')
    expect(clientOf('claude-vscode')).toBe('ide')
    expect(clientOf(undefined)).toBeNull()
  })
})
