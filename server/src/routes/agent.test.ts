import fs from 'node:fs'
import path from 'node:path'
import { AGENT_STATE_FILE, AgentViewSchema } from '@scout/shared'
import { makeComment, makeReview, makeTree } from '@scout/shared/testing/fixtures'
import { makePrReport } from '@scout/shared/testing/pr-review'
import request from 'supertest'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import type { Express } from 'express'
import { closeApp } from '../app.ts'
import { FIXTURE_SESSION_ID, appFor, createFixtureStore } from '../testing/fixture-store.ts'
import type { FixtureStore } from '../testing/fixture-store.ts'

let store: FixtureStore
let app: Express
beforeAll(async () => {
  store = await createFixtureStore()
  app = appFor(store.home)
  fs.mkdirSync(path.join(store.dir, 'review'), { recursive: true })
  fs.writeFileSync(path.join(store.dir, 'review', 'review.json'), JSON.stringify(makeReview({ sessionId: FIXTURE_SESSION_ID, comments: [makeComment({ id: 'c1' })] })))
})
afterAll(async () => {
  await closeApp(app)
  await store.cleanup()
})

const base = `/api/sessions/${FIXTURE_SESSION_ID}/agent`

describe('agent line', () => {
  it('creates requests on my comments, folds a repeated explain into one, and cancels', async () => {
    expect(AgentViewSchema.parse((await request(app).get(base)).body)).toEqual({ requests: [], state: null })
    const first = await request(app).post(`${base}/requests`).send({ kind: 'explain', comment: 'c1' })
    expect(first.status).toBe(201)
    expect(first.body).toMatchObject({ id: 'q1', kind: 'explain', comment: 'c1', cancelledAt: null })
    expect((await request(app).post(`${base}/requests`).send({ kind: 'explain', comment: 'c1' })).body.id).toBe('q1')
    expect((await request(app).post(`${base}/requests`).send({ kind: 'ask', comment: 'c1', text: 'Why?' })).body.id).toBe('q2')
    expect((await request(app).post(`${base}/requests`).send({ kind: 'ask', comment: 'c1', text: ' ' })).status).toBe(400)
    expect((await request(app).post(`${base}/requests`).send({ kind: 'rephrase', comment: 'c9' })).status).toBe(404)

    const cancelled = await request(app).post(`${base}/requests/q1/cancel`)
    expect(cancelled.body.cancelledAt).not.toBeNull()
    const view = AgentViewSchema.parse((await request(app).get(base)).body)
    expect(view.requests.map((r) => [r.id, r.cancelledAt !== null])).toEqual([['q1', true], ['q2', false]])
  })

  it('takes a reply on a PR-review finding, and refuses an unknown finding or an empty reply', async () => {
    fs.writeFileSync(path.join(store.dir, 'pr-review.json'), JSON.stringify(makePrReport(makeTree({ dirty: false }))))
    const created = await request(app).post(`${base}/requests`).send({ kind: 'finding', finding: 'f1', text: 'Shorter please' })
    expect(created.status).toBe(201)
    expect(created.body).toMatchObject({ kind: 'finding', finding: 'f1', text: 'Shorter please' })
    expect(created.body.comment).toBeUndefined()
    expect((await request(app).post(`${base}/requests`).send({ kind: 'finding', finding: 'nope', text: 'x' })).status).toBe(404)
    expect((await request(app).post(`${base}/requests`).send({ kind: 'finding', finding: 'f1', text: '  ' })).status).toBe(400)
    expect((await request(app).post(`${base}/requests`).send({ kind: 'finding', comment: 'c1', text: 'x' })).status).toBe(400)
    await request(app).post(`${base}/requests/${created.body.id}/cancel`)
  })

  it('reads the agent state and refuses to cancel an answered request', async () => {
    const at = '2026-12-18T10:00:00.000Z'
    fs.writeFileSync(path.join(store.dir, AGENT_STATE_FILE), JSON.stringify({ sessionId: FIXTURE_SESSION_ID, listeningAt: at, working: null, client: 'desktop', seenSentAt: null, answers: { q2: { text: 'Because.', at } } }))
    const view = AgentViewSchema.parse((await request(app).get(base)).body)
    expect(view.state?.answers['q2']?.text).toBe('Because.')
    expect((await request(app).post(`${base}/requests/q2/cancel`)).status).toBe(409)
  })
})
