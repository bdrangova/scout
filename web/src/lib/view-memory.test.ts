import { beforeEach, describe, expect, it } from 'vitest'
import { rememberView, viewOf } from './view-memory'

describe('Grid | Full memory', () => {
  beforeEach(() => window.localStorage.clear())

  it('opens on Full when nothing was chosen', () => {
    expect(viewOf(new URLSearchParams(), 'spec', 's1')).toBe('full')
  })

  it('opens on the view last used on that page of that session', () => {
    rememberView('evidence', 's1', 'grid')
    expect(viewOf(new URLSearchParams(), 'evidence', 's1')).toBe('grid')
    expect(viewOf(new URLSearchParams(), 'evidence', 's2')).toBe('full')
    expect(viewOf(new URLSearchParams(), 'spec', 's1')).toBe('full')
  })

  it('lets an explicit ?mode= win, reading scroll and swipe as Full', () => {
    rememberView('review', 's1', 'grid')
    expect(viewOf(new URLSearchParams('mode=swipe'), 'review', 's1')).toBe('full')
    expect(viewOf(new URLSearchParams('mode=scroll'), 'review', 's1')).toBe('full')
    rememberView('review', 's1', 'full')
    expect(viewOf(new URLSearchParams('mode=grid'), 'review', 's1')).toBe('grid')
  })

  it('opens a deep link on Full whatever was remembered', () => {
    rememberView('spec', 's1', 'grid')
    expect(viewOf(new URLSearchParams('doc=a'), 'spec', 's1', true)).toBe('full')
  })
})
