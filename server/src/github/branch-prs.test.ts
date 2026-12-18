import { describe, expect, it } from 'vitest'
import { BranchPrs, indexByBranch } from './branch-prs.ts'
import type { BranchPr } from './branch-prs.ts'

const pr = (number: number, headRef: string, updatedAt: string, state: BranchPr['state'] = 'open'): BranchPr => ({ number, url: `https://github.com/o/r/pull/${number}`, title: `PR ${number}`, state, baseRef: 'master', headRef, updatedAt, headSha: null })

describe('indexByBranch', () => {
  it('keeps the newest PR of a branch', () => {
    const byBranch = indexByBranch([pr(1, 'a', '2026-01-01T00:00:00Z', 'closed'), pr(2, 'a', '2026-02-01T00:00:00Z', 'merged'), pr(3, 'b', '2026-01-01T00:00:00Z')])
    expect(byBranch.get('a')?.number).toBe(2)
    expect(byBranch.get('b')?.number).toBe(3)
  })
})

describe('BranchPrs', () => {
  const listed = JSON.stringify([
    { number: 7, url: 'https://github.com/o/r/pull/7', title: 'Done', state: 'MERGED', isDraft: false, headRefName: 'qi-1-done', baseRefName: 'master', headRefOid: 'abc', updatedAt: '2026-12-01T00:00:00Z' },
    { number: 8, url: 'https://github.com/o/r/pull/8', title: 'WIP', state: 'OPEN', isDraft: true, headRefName: 'qi-2-wip', baseRefName: 'master', updatedAt: '2026-12-02T00:00:00Z' },
  ])

  it('maps GitHub states and asks GitHub once per repository while the answer is fresh', async () => {
    let calls = 0
    const prs = new BranchPrs(async () => {
      calls += 1
      return listed
    })
    const byBranch = await prs.forRepo('o/r', '/tmp')
    expect(byBranch?.get('qi-1-done')).toMatchObject({ number: 7, state: 'merged', headSha: 'abc' })
    expect(byBranch?.get('qi-2-wip')).toMatchObject({ state: 'draft', headSha: null })
    await prs.forRepo('o/r', '/tmp')
    expect(calls).toBe(1)
  })

  it('reads a failure as unknown', async () => {
    const prs = new BranchPrs(async () => {
      throw new Error('gh not found')
    })
    expect(await prs.forRepo('o/r', '/tmp')).toBeNull()
  })
})
