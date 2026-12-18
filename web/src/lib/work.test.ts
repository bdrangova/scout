import type { LooseCheckout, MainCheckout, WorktreeListResponse } from '@scout/shared'
import { describe, expect, it } from 'vitest'
import { sessionSummary, testRunSummary, worktreeSummary } from '@/test/fixtures'
import { buildWork, matchesWorkFilter, matchesWorkSearch, parseWorkFilter, sessionNeedsMe, titleWithoutTicket } from './work'

const NO_STATS = { files: 0, additions: 0, deletions: 0 }

function main(patch: Partial<MainCheckout> = {}): MainCheckout {
  return { path: '/p/app', name: 'app', branch: 'master', ticket: null, baseRef: 'origin/master', ahead: 0, behind: 0, stats: NO_STATS, uncommitted: 0, sessionIds: [], defaultBranch: 'master', onDefaultBranch: true, ...patch }
}

function loose(path: string, patch: Partial<LooseCheckout> = {}): LooseCheckout {
  return { path, name: path.split('/').at(-1) ?? path, branch: 'feature/x', ticket: null, baseRef: 'origin/master', ahead: 0, behind: 0, stats: NO_STATS, uncommitted: 0, sessionIds: [], mainRepo: '/p/other', ...patch }
}

function response(patch: Partial<WorktreeListResponse> = {}): WorktreeListResponse {
  return { folders: [], items: [], mainCheckouts: [], looseCheckouts: [], errors: [], ...patch }
}

const dev = sessionSummary({ id: 'dev', title: 'QI-1: Trial bar', tickets: [{ key: 'QI-1', url: null }], status: 'in-progress', updatedAt: '2026-10-02T00:00:00.000Z' })
const run = testRunSummary({ id: 'run', title: 'Trial bar run', counts: { scenarios: 4, pass: 2, fail: 2, gap: 0, na: 0, blocked: 0, uncertain: 0, planned: 0 }, updatedAt: '2026-10-03T00:00:00.000Z' })
const review = sessionSummary({ id: 'rev', kind: 'pr-review', title: 'Their PR', status: 'unreviewed', updatedAt: '2026-10-04T00:00:00.000Z', prReview: { findings: 3, author: 'hubot' } })

describe('parseWorkFilter', () => {
  it('knows the four pills and falls back to All', () => {
    expect(['needs-me', 'tests', 'archived', 'all'].map(parseWorkFilter)).toEqual(['needs-me', 'tests', 'archived', 'all'])
    expect(parseWorkFilter('nonsense')).toBe('all')
    expect(parseWorkFilter(null)).toBe('all')
  })
})

describe('titleWithoutTicket', () => {
  it('drops a leading ticket the chips already show, and only then', () => {
    expect(titleWithoutTicket('QI-1: Trial bar', [{ key: 'QI-1', url: null }])).toBe('Trial bar')
    expect(titleWithoutTicket('QI-1: Trial bar', [])).toBe('QI-1: Trial bar')
  })
})

describe('buildWork', () => {
  it('makes one row per worktree, titled by the development session, with a chip per session', () => {
    const worktree = worktreeSummary({ id: 'w1', name: 'trial-bar', sessionIds: ['dev', 'run'] })
    const [row] = buildWork(response({ items: [worktree] }), [dev, run]).rows
    expect(row?.type).toBe('worktree')
    expect(row?.title).toBe('Trial bar')
    expect(row?.to).toBe('/w/w1')
    expect(row?.chips.map((chip) => chip.text)).toEqual(['Test run · 2 pass 2 fail', 'Changes · In progress'])
    expect(row?.stats).toEqual({ files: 8, additions: 272, deletions: 51, ahead: 3, behind: 1, uncommitted: 0 })
    expect(row?.hasTests).toBe(true)
    expect(row?.needsMe).toBe(true)
  })

  it('opens a run of work that has a development session in that session\'s Evidence tab, and a lone run on its own page', () => {
    const worktree = worktreeSummary({ id: 'w1', name: 'trial-bar', sessionIds: ['dev', 'run'] })
    const [row] = buildWork(response({ items: [worktree] }), [dev, run]).rows
    const tests = row?.chips.find((chip) => chip.kind === 'tests')
    expect(tests?.to).toBe(`/s/dev/evidence?run=${run.id}`)
    expect(row?.chips.map((chip) => chip.sessionTitle)).toEqual([run.title, dev.title])
    const alone = buildWork(response({ items: [worktreeSummary({ id: 'w2', name: 'spike', sessionIds: ['run'] })] }), [run]).rows[0]
    expect(alone?.chips[0]?.to).toBe(`/t/${run.id}`)
  })

  it('titles a worktree without sessions by its branch', () => {
    const [row] = buildWork(response({ items: [worktreeSummary({ id: 'w1', name: 'x', branch: 'feature/a', ticket: null })] }), []).rows
    expect(row?.title).toBe('feature/a')
    expect(row?.chips).toEqual([])
  })

  it('adds a PR chip once per PR', () => {
    const pr = { number: 9, url: 'https://github.com/o/r/pull/9', state: 'open' as const, title: 't', baseRef: 'master', headRef: 'h', updatedAt: '2026-10-01T00:00:00.000Z' }
    const other = sessionSummary({ id: 'dev2', title: 'Second', pr, updatedAt: '2026-10-01T00:00:00.000Z' })
    const [row] = buildWork(response({ items: [worktreeSummary({ id: 'w1', name: 'x', sessionIds: ['dev', 'dev2'] })] }), [{ ...dev, pr }, other]).rows
    const chips = row?.chips.filter((chip) => chip.kind === 'pr') ?? []
    expect(chips).toHaveLength(1)
    expect(chips[0]).toMatchObject({ text: 'PR #9 · open', href: 'https://github.com/o/r/pull/9', to: null })
  })

  it('groups the sessions of one repository and branch into one loose row, and drops loose checkouts with no sessions', () => {
    const rows = buildWork(
      response({ looseCheckouts: [loose('/a/repo', { sessionIds: ['dev'] }), loose('/b/repo', { sessionIds: ['run'] }), loose('/c/repo', { branch: 'other', sessionIds: [] })] }),
      [dev, run],
    ).rows
    expect(rows).toHaveLength(1)
    expect(rows[0]?.type).toBe('loose')
    expect(rows[0]?.chips).toHaveLength(2)
    expect(rows[0]?.to).toBeNull()
  })

  it('opens the only session of a row that is not a worktree', () => {
    const [row] = buildWork(response({ looseCheckouts: [loose('/a/repo', { sessionIds: ['dev'] })] }), [dev]).rows
    expect(row?.to).toBe('/s/dev')
  })

  it('marks a PR review of someone else\'s PR with its author, but not when there is a development session too', () => {
    const [alone] = buildWork(response({ looseCheckouts: [loose('/a', { sessionIds: ['rev'] })] }), [review]).rows
    expect(alone?.prReviewOf).toEqual({ author: 'hubot' })
    expect(alone?.chips[0]?.text).toBe('Findings 3')
    const [both] = buildWork(response({ looseCheckouts: [loose('/a', { sessionIds: ['rev', 'dev'] })] }), [review, dev]).rows
    expect(both?.prReviewOf).toBeNull()
  })

  it('pins main checkouts first, and a main checkout on a worktree\'s branch hands its sessions over', () => {
    const worktree = worktreeSummary({ id: 'w1', name: 'trial-bar', branch: 'feature/x', sessionIds: [] })
    const { rows } = buildWork(response({ items: [worktree], mainCheckouts: [main({ branch: 'feature/x', onDefaultBranch: false, sessionIds: ['dev'] })] }), [dev])
    expect(rows.map((row) => row.type)).toEqual(['main', 'worktree'])
    expect(rows[0]?.chips).toEqual([])
    expect(rows[0]?.alsoInWorktree).toEqual({ id: 'w1', name: 'trial-bar' })
    expect(rows[0]?.main).toEqual({ defaultBranch: 'master', onDefaultBranch: false })
    expect(rows[1]?.chips.map((chip) => chip.text)).toEqual(['Changes · In progress'])
  })

  it('keeps the sessions on a main checkout that has no worktree twin', () => {
    const { rows } = buildWork(response({ mainCheckouts: [main({ sessionIds: ['dev'], uncommitted: 2 })] }), [dev])
    expect(rows[0]?.alsoInWorktree).toBeNull()
    expect(rows[0]?.chips).toHaveLength(1)
    expect(rows[0]?.folder).toBe('app')
    expect(rows[0]?.stats.uncommitted).toBe(2)
  })

  it('sorts the rest by newest activity, rows without sessions last by name', () => {
    const rows = buildWork(
      response({ items: [worktreeSummary({ id: 'b', name: 'b', branch: 'b-branch', sessionIds: [] }), worktreeSummary({ id: 'a', name: 'a', branch: 'a-branch', sessionIds: [] })], looseCheckouts: [loose('/x', { sessionIds: ['rev'] })] }),
      [review],
    ).rows
    expect(rows.map((row) => row.title)).toEqual(['Their PR', 'a-branch', 'b-branch'])
  })
})

describe('sessionNeedsMe', () => {
  it('waits for the reviewer unless approved or never opened with nothing to review', () => {
    expect(sessionNeedsMe(dev)).toBe(true)
    expect(sessionNeedsMe(sessionSummary({ id: 'a', title: 'a', status: 'approved' }))).toBe(false)
    expect(sessionNeedsMe(sessionSummary({ id: 'b', title: 'b', status: 'sent' }))).toBe(false)
    expect(sessionNeedsMe(sessionSummary({ id: 'c', title: 'c', status: 'unreviewed', progress: { reviewed: 0, total: 0 } }))).toBe(false)
  })
})

describe('filters and search', () => {
  it('filters on needs-me and tests; All shows everything, Archived shows none of the live rows', () => {
    const { rows } = buildWork(response({ looseCheckouts: [loose('/x', { sessionIds: ['run'] }), loose('/y', { branch: 'y', mainRepo: '/y', sessionIds: ['rev'] })] }), [run, review])
    const tests = rows.filter((row) => matchesWorkFilter(row, 'tests'))
    expect(tests).toHaveLength(1)
    expect(rows.filter((row) => matchesWorkFilter(row, 'development'))).toHaveLength(0)
    expect(rows.filter((row) => matchesWorkFilter(row, 'pr-reviews'))).toHaveLength(1)
    expect(rows.filter((row) => matchesWorkFilter(row, 'all'))).toHaveLength(2)
    expect(rows.filter((row) => matchesWorkFilter(row, 'archived'))).toHaveLength(0)
  })

  it('needs every word of the query, in the title, folder, branch, tickets or author', () => {
    const { rows } = buildWork(response({ looseCheckouts: [loose('/x/app-two', { sessionIds: ['rev'] })] }), [review])
    const row = rows[0]
    if (!row) throw new Error('no row')
    expect(matchesWorkSearch(row, 'hubot their')).toBe(true)
    expect(matchesWorkSearch(row, 'app-two')).toBe(true)
    expect(matchesWorkSearch(row, 'hubot zzz')).toBe(false)
    expect(matchesWorkSearch(row, '  ')).toBe(true)
  })
})

describe('merged work and running apps', () => {
  const mergedPr = { number: 9, url: 'https://github.com/o/r/pull/9', title: 'Done', state: 'merged' as const, baseRef: 'master', headRef: 'qi-1-trial', updatedAt: '2026-12-01T00:00:00.000Z' }

  it('marks a worktree whose GitHub PR is merged (fresher than the session) and offers it under Merged', () => {
    const openPr = { ...mergedPr, state: 'open' as const }
    const worktree = worktreeSummary({ id: 'aaaaaaaaaaaa', name: 'trial', pr: mergedPr, sessionIds: ['dev'], appUrl: 'http://localhost:3000' })
    const [row] = buildWork(response({ items: [worktree] }), [{ ...dev, pr: openPr }]).rows
    expect(row?.merged).toBe(true)
    expect(row?.chips.find((chip) => chip.kind === 'pr')?.text).toBe('PR #9 · merged')
    expect(row?.appUrl).toBe('http://localhost:3000')
    expect(row?.worktree).toEqual({ id: 'aaaaaaaaaaaa', name: 'trial' })
    expect(row && matchesWorkFilter(row, 'merged')).toBe(true)
  })

  it('leaves open work out of Merged', () => {
    const [row] = buildWork(response({ items: [worktreeSummary({ id: 'bbbbbbbbbbbb', name: 'wip', pr: null })] }), []).rows
    expect(row?.merged).toBe(false)
    expect(row?.appUrl).toBeNull()
    expect(row && matchesWorkFilter(row, 'merged')).toBe(false)
  })
})

