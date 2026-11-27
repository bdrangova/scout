import { describe, expect, it } from 'vitest'
import type { LocalPrReview } from '@scout/shared'
import { assignedPr, assignedResponse } from '@/test/github-fixtures'
import { inboxView, waitingCount } from './inbox'

const URL_B = 'https://github.com/acme/app/pull/13'
const URL_C = 'https://github.com/acme/app/pull/14'

function local(status: LocalPrReview['status']): LocalPrReview {
  return { session: { id: `s-${status}`, state: 'pending' }, title: 'Rename', pr: { url: URL_B, repo: 'acme/app', number: 13 }, status, updatedAt: '2026-10-30T09:00:00.000Z' }
}

describe('inboxView', () => {
  it('keeps only PRs nobody started: not in progress, ignored or approved ones; not your own', () => {
    const view = inboxView(
      assignedResponse({
        authored: [assignedPr({ url: URL_C, number: 14, author: 'me' })],
        assignedToMe: [assignedPr(), assignedPr({ url: URL_B, number: 13, status: 'in-progress' }), assignedPr({ url: URL_C, number: 15, status: 'ignored' })],
        teams: [{ id: 'be', name: 'Backend', prs: [assignedPr({ number: 16, url: 'https://github.com/acme/app/pull/16', status: 'approved' })] }],
        other: [local('pending'), local('in-progress')],
      }),
    )
    expect(view.assigned.map((pr) => pr.number)).toEqual([12])
    expect(view.teams).toEqual([{ id: 'be', name: 'Backend', prs: [] }])
    expect(view.other).toHaveLength(1)
  })
})

describe('waitingCount', () => {
  it('is 0 without an answer', () => {
    expect(waitingCount(null)).toBe(0)
  })

  it('counts only the PRs assigned to me, not team PRs or the Other reviews', () => {
    const both = assignedPr()
    const count = waitingCount(
      assignedResponse({ assignedToMe: [both], teams: [{ id: 'be', name: 'Backend', prs: [both, assignedPr({ url: URL_B, number: 13 })] }], other: [local('pending')] }),
    )
    expect(count).toBe(1)
  })
})
