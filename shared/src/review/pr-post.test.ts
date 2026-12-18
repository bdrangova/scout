import { describe, expect, it } from 'vitest'
import type { PrCommentView } from '../schemas/pr-comments.ts'
import { makePrComment } from '../testing/fixtures.ts'
import { claimOverlap, fileLevelBody, inlineReviewComment, matchExistingThread, prPlacement, reviewBody } from './pr-post.ts'
import { parsePatchLines } from './patch-lines.ts'

const view = (overrides: Partial<PrCommentView> = {}): PrCommentView => ({
  ...makePrComment({ body: 'The declined payment still upgrades the plan here.' }),
  status: 'open', trusted: true, resolution: null, closedBy: null, isReply: false, inLastSend: false, anchor: null, ...overrides,
}) as PrCommentView
const item = { path: 'src/a.tsx', anchor: { side: 'new' as const, line: 14 }, title: 'Declined payment upgrades plan', body: 'A declined payment still upgrades the plan.' }

describe('PR posting rules', () => {
  it('puts overall feedback in the summary, lines in the diff inline, and anything else file-level', () => {
    const lines = parsePatchLines('@@ -1,2 +1,3 @@\n a\n+b\n c\n')
    expect(prPlacement({ path: null }, lines)).toBe('summary')
    expect(prPlacement({ path: 'a.ts', anchor: { side: 'new', line: 2 } }, lines)).toBe('inline')
    expect(prPlacement({ path: 'a.ts', anchor: { side: 'new', line: 2, endLine: 9 } }, lines)).toBe('file')
    expect(prPlacement({ path: 'a.ts' }, lines)).toBe('file')
    expect(prPlacement({ path: 'a.ts', anchor: { side: 'old', line: 1 } }, null)).toBe('file')
  })

  it('finds the human thread on nearby lines that makes the same point', () => {
    expect(claimOverlap('declined payment upgrades', 'payment declined, plan upgrades')).toBe(1)
    expect(matchExistingThread(item, [view()])?.author).toBe('maya')
    expect(matchExistingThread(item, [view({ line: 30 })])).toBeNull()
    expect(matchExistingThread(item, [view({ body: 'nit: rename this variable.' })])).toBeNull()
    expect(matchExistingThread(item, [view({ author: { login: 'copilot', isBot: true, kind: 'copilot' } })])).toBeNull()
    expect(matchExistingThread(item, [view({ isReply: true }), view({ resolvedOnGitHub: true }), view({ side: 'old' }), view({ path: 'src/b.tsx' })])).toBeNull()
    expect(matchExistingThread({ ...item, anchor: undefined }, [view()])).toBeNull()
  })

  it('shapes the GitHub payload pieces', () => {
    expect(inlineReviewComment('a.ts', { side: 'old', line: 3, endLine: 5 }, 'x')).toEqual({ path: 'a.ts', body: 'x', side: 'LEFT', line: 5, start_line: 3, start_side: 'LEFT' })
    expect(reviewBody('  Summary ', ['One', ' '])).toBe('Summary\n\nOne')
    expect(fileLevelBody({ side: 'new', line: 4, endLine: 6 }, 'x')).toBe('**lines 4–6**\n\nx')
  })
})
