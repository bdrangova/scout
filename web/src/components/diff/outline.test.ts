import { describe, expect, it } from 'vitest'
import { parsePatchLines } from '@scout/shared'
import { extendAnchor } from './line-comments'
import { foldCss, unchangedRanges } from './outline'

describe('extendAnchor', () => {
  it('grows the range to the clicked line on the same side', () => {
    expect(extendAnchor({ side: 'new', line: 10 }, 'new', 14)).toEqual({ side: 'new', line: 10, endLine: 14 })
    expect(extendAnchor({ side: 'new', line: 10, endLine: 14 }, 'new', 6)).toEqual({ side: 'new', line: 6, endLine: 14 })
  })
  it('starts over on the other side', () => {
    expect(extendAnchor({ side: 'new', line: 10 }, 'old', 3)).toEqual({ side: 'old', line: 3 })
  })
})

describe('unchangedRanges', () => {
  it('keeps unchanged multi-line declarations, outermost only', () => {
    const items = [
      { name: 'class A', start: 1, end: 20, depth: 0, change: 'unchanged' as const },
      { name: 'run()', start: 2, end: 6, depth: 1, change: 'unchanged' as const },
      { name: 'b()', start: 22, end: 30, depth: 0, change: 'changed' as const },
      { name: 'c()', start: 32, end: 32, depth: 0, change: 'unchanged' as const },
    ]
    expect(unchangedRanges(items)).toEqual([{ start: 1, end: 20, name: 'class A' }])
  })
})

describe('foldCss', () => {
  it('hides the folded lines after the first, and deletions inside', () => {
    const patch = ['--- a/x.ts', '+++ b/x.ts', '@@ -1,4 +1,4 @@', ' function f() {', '-  old()', '+  next()', '   more()', ' }'].join('\n')
    const css = foldCss([{ start: 1, end: 4, name: 'f()' }], parsePatchLines(patch))
    expect(css).toContain('[data-line="2"]:not([data-line-type="change-deletion"])')
    expect(css).toContain('[data-line="4"]:not')
    expect(css).not.toContain('[data-line="1"]:not')
    expect(css).toContain('[data-line="2"][data-line-type="change-deletion"]')
  })
  it('is empty with nothing folded', () => {
    expect(foldCss([], [])).toBe('')
  })
})
