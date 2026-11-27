import type { WorktreeListResponse } from '@scout/shared'
import { describe, expect, it } from 'vitest'
import { sessionSummary, testRunSummary, worktreeSummary } from '@/test/fixtures'
import { assignedPr, assignedResponse } from '@/test/github-fixtures'
import { inboxPrs, latestSessions } from './latest'
import { buildWork } from './work'

const dev = sessionSummary({ id: 'dev', title: 'QI-1: Trial bar', tickets: [{ key: 'QI-1', url: null }], status: 'in-progress', updatedAt: '2026-10-02T00:00:00.000Z' })
const run = testRunSummary({ id: 'run', title: 'Trial bar run', updatedAt: '2026-10-03T00:00:00.000Z' })
const review = sessionSummary({ id: 'rev', kind: 'pr-review', title: 'Their PR', updatedAt: '2026-10-04T00:00:00.000Z' })
const old = sessionSummary({ id: 'old', title: 'Old one', updatedAt: '2026-09-01T00:00:00.000Z' })
const response: WorktreeListResponse = {
  folders: [],
  items: [worktreeSummary({ id: 'wt', name: 'trial', sessionIds: ['dev', 'run'] })],
  mainCheckouts: [],
  looseCheckouts: [],
  errors: [],
}

describe('latestSessions', () => {
  const sessions = [dev, run, review, old, { id: 'broken', error: 'x' } as never]
  const { rows } = buildWork(response, sessions)

  it('takes the newest development sessions and test runs first, leaving out PR reviews and broken ones, and counts them all', () => {
    const { items, total } = latestSessions(rows, sessions, 2)
    expect(items.map((item) => item.id)).toEqual(['run', 'dev'])
    expect(total).toBe(3)
  })

  it('labels the kind and the first ticket', () => {
    const { items } = latestSessions(rows, sessions, 10)
    expect(items.map((item) => item.kindLabel)).toEqual(['Test run', 'Development', 'Development'])
    expect(items.map((item) => item.ticket)).toEqual([null, 'QI-1', null])
  })

  it('opens a test run of a development session inside its Evidence tab, and an unplaced session on its own route', () => {
    const { items } = latestSessions(rows, sessions, 10)
    expect(items.find((item) => item.id === 'run')?.to).toBe('/s/dev/evidence?run=run')
    expect(items.find((item) => item.id === 'dev')?.to).toBe('/s/dev')
    expect(items.find((item) => item.id === 'old')).toMatchObject({ to: '/s/old', tone: 'neutral' })
  })

  it('has nothing for no sessions or a zero limit', () => {
    expect(latestSessions([], [], 5)).toEqual({ items: [], total: 0 })
    expect(latestSessions(rows, sessions, 0).items).toEqual([])
  })
})

describe('inboxPrs', () => {
  const a = assignedPr({ url: 'https://github.com/acme/app/pull/1', number: 1, title: 'One' })
  const b = assignedPr({ url: 'https://github.com/acme/app/pull/2', number: 2, title: 'Two', session: { id: '20261026-0900-two-aaaa', state: 'live' } })
  const data = assignedResponse({
    assignedToMe: [a],
    teams: [{ id: 't', name: 'Team', prs: [a, b] }],
    other: [{ session: { id: '20261026-0901-local-bbbb', state: 'pending' }, title: 'Local one', pr: null, status: 'pending', updatedAt: '2026-10-30T10:00:00.000Z' }],
  })

  const c = assignedPr({ url: 'https://github.com/acme/app/pull/3', number: 3, title: 'Three', session: { id: '20261026-0900-three-cccc', state: 'live' } })
  const mine = assignedResponse({ assignedToMe: [a, c], teams: [{ id: 't', name: 'Team', prs: [a, b] }] })

  it('lists only the PRs assigned to me: no team PRs, no other reviews', () => {
    expect(inboxPrs(data, 10).items.map((item) => item.title)).toEqual(['#1 - One'])
    expect(inboxPrs(data, 10).total).toBe(1)
    const { items, total } = inboxPrs(mine, 1)
    expect(items.map((item) => item.title)).toEqual(['#1 - One'])
    expect(total).toBe(2)
  })

  it('says #number - title with the author underneath, and links a PR to its session when it has one', () => {
    const { items } = inboxPrs(mine, 10)
    expect(items[0]).toMatchObject({ title: '#1 - One', subtitle: 'octocat', to: null })
    expect(items[1]).toMatchObject({ title: '#3 - Three', to: '/s/20261026-0900-three-cccc' })
  })

  it('is empty before GitHub answers', () => {
    expect(inboxPrs(null, 5)).toEqual({ items: [], total: 0 })
  })
})
