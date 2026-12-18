import fs from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import request from 'supertest'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import type { Express } from 'express'
import { currentProposal, emptyReview, parsePatchLines, PrPostPlanSchema, PostPrReviewResultSchema } from '@scout/shared'
import type { PrReviewReport, Review, WorkingTree } from '@scout/shared'
import { makeComment, makeManifest, T0 } from '@scout/shared/testing/fixtures'
import { makePrReport } from '@scout/shared/testing/pr-review'
import { gitText } from '@scout/shared/git/run'
import { computeWorkingTree } from '@scout/shared/git/working-tree'
import { publishReport, reportRevision } from '@scout/shared/pr-review/report'
import { appFor } from '../testing/fixture-store.ts'
import { closeApp } from '../app.ts'
import { GhCommandError, type GhRunner } from '../github/gh.ts'
import { prTarget, resetViewerLogin } from '../github/pr-post.ts'

let home: string, repo: string, dir: string, app: Express, tree: WorkingTree, report: PrReviewReport, review: Review
const id = '20261218-0900-pr-post-abcd'
const GIT_ENV = { ...process.env, GIT_AUTHOR_NAME: 'Test', GIT_AUTHOR_EMAIL: 't@example.test', GIT_COMMITTER_NAME: 'Test', GIT_COMMITTER_EMAIL: 't@example.test' }
const git = (args: string[]) => gitText(repo, args, { env: GIT_ENV })

/** A fake GitHub: records every call; `login` is who gh is signed in as; `rejectLines` refuses the first review that has inline comments. */
const calls: { args: readonly string[]; input: unknown }[] = []
let login = 'reviewer'
let rejectLines = false
let nextId = 100
const gh: GhRunner = async (args, _cwd, options) => {
  const input = options?.input === undefined ? null : JSON.parse(options.input)
  calls.push({ args, input })
  if (args[1] === 'user') return `${login}\n`
  const endpoint = args[3] ?? ''
  if (endpoint.endsWith('/reviews') && rejectLines && (input as { comments: unknown[] }).comments.length > 0) {
    rejectLines = false
    throw new GhCommandError('gh failed', { stderr: 'HTTP 422: Unprocessable Entity (Pull request review thread line must be part of the diff)', missing: false })
  }
  nextId += 1
  return JSON.stringify({ id: nextId, html_url: `https://github.com/acme/app/pull/7#x${nextId}` })
}

beforeAll(async () => {
  home = await fs.realpath(await fs.mkdtemp(path.join(os.tmpdir(), 'scout-pr-post-')))
  repo = path.join(home, 'repo'); dir = path.join(home, 'sessions', id)
  await fs.mkdir(repo); await fs.mkdir(dir, { recursive: true })
  await git(['init', '-q', '-b', 'main'])
  await fs.writeFile(path.join(repo, 'a.ts'), 'export const a = 1\n')
  await fs.writeFile(path.join(repo, 'b.ts'), 'export const b = 1\n')
  await git(['add', '.']); await git(['commit', '-qm', 'base'])
  await git(['checkout', '-qb', 'feature/review'])
  await fs.writeFile(path.join(repo, 'a.ts'), 'export const a = 2\n')
  await fs.writeFile(path.join(repo, 'b.ts'), 'export const b = 2\n')
  await git(['add', '.']); await git(['commit', '-qm', 'head'])
  const result = await computeWorkingTree({ repo, baseRef: 'main' }); tree = result.tree
  report = makePrReport(tree)
  report.overview = { summary: ['Changes a and b.'], tags: [], title: 'Bump', description: '', author: 'octo', headRef: 'feature/review', baseRef: 'main', labels: [], draft: false, openedAt: T0, commits: 1, tickets: [] }
  report.findings[0]!.anchor = { side: 'new', line: parsePatchLines(result.patches.get('a.ts')!).find((r) => r.new !== null)!.new! }
  await fs.writeFile(path.join(dir, 'manifest.json'), JSON.stringify(makeManifest({ id, kind: 'pr-review', repo: { path: repo, baseRef: 'main', branch: 'feature/review', remote: null } })))
  report = await publishReport(dir, report, home, tree, result.patches)
  review = emptyReview(id)
  review.prProposals = { f1: { ...currentProposal(report, report.findings[0]!, review), body: 'Declined payments still change the plan.', verdict: 'approved' } }
  review.comments = [
    makeComment({ id: 'c1', target: { kind: 'file', ref: 'b.ts', anchor: { side: 'new', line: 40 } }, body: 'This line is outside the diff.' }),
    makeComment({ id: 'c2', target: { kind: 'overall', ref: null }, body: 'Nice cleanup overall.' }),
  ]
  review.nextCommentId = 3
  await fs.mkdir(path.join(dir, 'review'), { recursive: true })
  await fs.writeFile(path.join(dir, 'review', 'review.json'), JSON.stringify(review))
  app = appFor(home, { gh })
})
afterAll(async () => { if (app) await closeApp(app); if (home) await fs.rm(home, { recursive: true, force: true }) })
beforeEach(() => { calls.length = 0 })

const base = `/api/sessions/${id}/pr-review`
const body = (extra: Record<string, unknown>) => ({ summary: '', replyInThread: [], reportRevision: reportRevision(report), treeFingerprint: tree.fingerprint, reviewUpdatedAt: review.updatedAt, ...extra })
const posts = () => calls.filter((c) => c.args[0] === 'api' && c.args[2] === 'POST')

describe('posting a PR review to GitHub', () => {
  it('plans where each comment lands', async () => {
    const plan = PrPostPlanSchema.parse((await request(app).get(`${base}/post-plan`)).body)
    expect(plan.ownPr).toBe(false)
    expect(plan.items.map((i) => [i.key, i.placement, i.posted])).toEqual([['proposal:f1', 'inline', null], ['comment:c1', 'file', null], ['comment:c2', 'summary', null]])
  })

  it('posts only the ticked comments as one review, and a second click posts nothing new', async () => {
    const res = await request(app).post(`${base}/post`).send(body({ event: 'request-changes', summary: 'Two things to fix.', items: ['proposal:f1', 'comment:c2'] }))
    expect(res.status).toBe(200)
    const result = PostPrReviewResultSchema.parse(res.body)
    expect(result.posted.map((p) => p.key)).toEqual(['proposal:f1', 'comment:c2'])
    expect(posts()).toHaveLength(1)
    const sent = posts()[0]!
    expect(sent.args[3]).toBe(`repos/${report.pr.repository}/pulls/${report.pr.number}/reviews`)
    expect(sent.input).toMatchObject({ commit_id: report.headSha, event: 'REQUEST_CHANGES', body: 'Two things to fix.\n\nNice cleanup overall.' })
    expect((sent.input as { comments: unknown[] }).comments).toEqual([{ path: 'a.ts', body: 'Declined payments still change the plan.', side: 'RIGHT', line: report.findings[0]!.anchor.line }])

    calls.length = 0
    const again = PostPrReviewResultSchema.parse((await request(app).post(`${base}/post`).send(body({ event: 'comment', summary: 'Again', items: ['proposal:f1', 'comment:c2'] }))).body)
    expect(again.skipped).toEqual(['proposal:f1', 'comment:c2'])
    expect(posts()[0]!.input).toMatchObject({ event: 'COMMENT', body: 'Again', comments: [] })
    const plan = PrPostPlanSchema.parse((await request(app).get(`${base}/post-plan`)).body)
    expect(plan.items.find((i) => i.key === 'proposal:f1')?.posted).not.toBeNull()
    expect(plan.reviews).toHaveLength(2)
  })

  it('posts a comment outside the diff as a file comment naming its lines', async () => {
    const result = PostPrReviewResultSchema.parse((await request(app).post(`${base}/post`).send(body({ event: 'comment', items: ['comment:c1'] }))).body)
    expect(result.posted).toEqual([{ key: 'comment:c1', placement: 'file', url: expect.any(String) }])
    const file = posts().find((c) => c.args[3]?.endsWith('/comments'))!
    expect(file.input).toMatchObject({ path: 'b.ts', subject_type: 'file', body: '**line 40**\n\nThis line is outside the diff.' })
  })

  it('refuses a stale request and a request-changes without a summary', async () => {
    expect((await request(app).post(`${base}/post`).send(body({ event: 'comment', items: [], reviewUpdatedAt: 'old' }))).status).toBe(409)
    expect((await request(app).post(`${base}/post`).send(body({ event: 'request-changes', items: [] }))).status).toBe(400)
    expect((await request(app).post(`${base}/post`).send(body({ event: 'comment', items: ['comment:c9'] }))).status).toBe(409)
    expect(posts()).toHaveLength(0)
  })
})

describe('GitHub rules', () => {
  it('only comments on my own PR, and retries a refused line once as a file comment', async () => {
    // A fresh session state: forget what was posted.
    await fs.rm(path.join(dir, 'review', 'pr-posts.json'), { force: true })
    resetViewerLogin()
    login = 'Octo'
    expect(PrPostPlanSchema.parse((await request(app).get(`${base}/post-plan`)).body).ownPr).toBe(true)
    rejectLines = true
    const result = PostPrReviewResultSchema.parse((await request(app).post(`${base}/post`).send(body({ event: 'approve', items: ['proposal:f1'] }))).body)
    expect(result.movedToFile).toEqual(['proposal:f1'])
    expect(result.posted).toEqual([{ key: 'proposal:f1', placement: 'file', url: expect.any(String) }])
    const reviews = posts().filter((c) => c.args[3]?.endsWith('/reviews'))
    expect(reviews.map((c) => (c.input as { event: string }).event)).toEqual(['COMMENT', 'COMMENT'])
  })
})

describe('the PR it posts to', () => {
  it('must be a plain owner/name that matches the PR link', () => {
    expect(prTarget({ repository: 'acme/app', number: 42, url: 'https://github.com/acme/app/pull/42' })).toEqual({ repo: 'acme/app', prNumber: 42 })
    for (const bad of [
      { repository: 'acme/app/../../user', number: 42, url: 'https://github.com/acme/app/pull/42' },
      { repository: 'acme/..', number: 42, url: 'https://github.com/acme/../pull/42' },
      { repository: 'acme/app', number: 43, url: 'https://github.com/acme/app/pull/42' },
      { repository: 'acme/other', number: 42, url: 'https://github.com/acme/app/pull/42' },
      { repository: 'acme/app', number: 42, url: 'https://evil.example/acme/app/pull/42' },
    ]) expect(() => prTarget(bad)).toThrow(/not a GitHub PR link/)
  })
})
