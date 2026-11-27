import type { SessionDetail } from '@scout/shared'
import { makeManifest } from '@scout/shared/testing/fixtures'
import { makePrReport } from '@scout/shared/testing/pr-review'
import { describe, expect, it } from 'vitest'
import { sessionDetailFixture, testRunDetailFixture } from '@/test/fixtures'
import { CODE_REVIEW_SHELL, hasPrSummary, PR_REVIEW_SHELL, TEST_RUN_SHELL, visibleSectionsOf } from './shell-config'

const report = makePrReport(sessionDetailFixture.tree)
const overview: NonNullable<typeof report.overview> = { summary: ['x'], tags: ['feature'], title: 't', description: '', author: 'a', headRef: 'h', baseRef: 'b', labels: [], draft: false, openedAt: report.createdAt, commits: 1, tickets: [] }
const prDetail = (withOverview: boolean): SessionDetail => ({
  ...sessionDetailFixture,
  manifest: makeManifest({ kind: 'pr-review' }),
  prReview: withOverview ? { ...report, overview } : { ...report, overview: undefined },
})

describe('shell config', () => {
  it('gives a development session Spec, Changes and Evidence, with no Extras, Journal, Blueprint or Submit tab', () => {
    expect(visibleSectionsOf(CODE_REVIEW_SHELL, sessionDetailFixture)).toEqual(['spec', 'files', 'evidence'])
    expect(CODE_REVIEW_SHELL.sectionLabel('files')).toBe('Changes')
  })

  it('counts every document in Spec: sources plus extras', () => {
    expect(CODE_REVIEW_SHELL.sectionCount?.('spec', sessionDetailFixture)).toBe(sessionDetailFixture.spec.length + sessionDetailFixture.extras.length)
  })

  it('gives a PR review Summary, Changes and Findings, and hides Summary until there is one', () => {
    expect(visibleSectionsOf(PR_REVIEW_SHELL, prDetail(true))).toEqual(['summary', 'files', 'evidence'])
    expect(visibleSectionsOf(PR_REVIEW_SHELL, prDetail(false))).toEqual(['files', 'evidence'])
    expect(hasPrSummary(prDetail(true))).toBe(true)
    expect(hasPrSummary(prDetail(false))).toBe(false)
    expect(PR_REVIEW_SHELL.sectionLabel('evidence')).toBe('Findings')
  })

  it('gives a test run one surface, Review: no tab strip sections beyond it', () => {
    expect(visibleSectionsOf(TEST_RUN_SHELL, testRunDetailFixture)).toEqual(['review'])
    expect(TEST_RUN_SHELL.sectionLabel('review')).toBe('Review')
    expect(hasPrSummary(testRunDetailFixture)).toBe(false)
  })
})
