import { afterEach, describe, expect, it } from 'vitest'
import { backTargetFor, currentBackTarget, rememberBackTarget, resetBackTarget } from './back-target'

describe('back target', () => {
  afterEach(resetBackTarget)

  it('falls back to Work, or the Inbox for a PR review, when nothing was visited', () => {
    expect(currentBackTarget(false)).toEqual({ to: '/', label: 'Back to Work' })
    expect(currentBackTarget(true)).toEqual({ to: '/pr', label: 'Back to Inbox' })
  })

  it('returns to the work item the session was opened from, with its query', () => {
    rememberBackTarget('/w/wt-1', '?tab=sessions')
    rememberBackTarget('/s/abc/files', '')
    rememberBackTarget('/s/abc/spec', '')
    expect(currentBackTarget(false)).toEqual({ to: '/w/wt-1?tab=sessions', label: 'Back to work item' })
  })

  it('keeps the Work filter', () => {
    rememberBackTarget('/', '?filter=tests')
    rememberBackTarget('/t/run-1/review', '')
    expect(currentBackTarget(false).to).toBe('/?filter=tests')
  })

  it('ignores session, test-run and not-started PR pages', () => {
    expect(backTargetFor('/s/x/files')).toBeNull()
    expect(backTargetFor('/t/x/review/s1')).toBeNull()
    expect(backTargetFor('/pr/p/12')).toBeNull()
  })
})
