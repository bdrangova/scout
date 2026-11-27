import { describe, expect, it } from 'vitest'
import { modeSearch, parseChangesMode, parseMode, toggledGridMode } from './mode'

describe('mode', () => {
  it('parses grid and falls back to swipe (the retired scroll included)', () => {
    expect(parseMode('grid')).toBe('grid')
    expect(parseMode('swipe')).toBe('swipe')
    expect(parseMode('scroll')).toBe('swipe')
    expect(parseMode('bogus')).toBe('swipe')
    expect(parseMode(null)).toBe('swipe')
  })

  it('G toggles between the grid and the cards', () => {
    expect(toggledGridMode('swipe')).toBe('grid')
    expect(toggledGridMode('grid')).toBe('swipe')
  })

  it('modeSearch switches the mode and keeps the commit scope', () => {
    expect(modeSearch(new URLSearchParams('mode=swipe&commit=uncommitted'), 'grid')).toBe('?mode=grid&commit=uncommitted')
  })

  it('reads the Changes page view: diagram, grid or File (swipe), the fallback when absent', () => {
    expect(parseChangesMode('diagram', 'swipe')).toBe('diagram')
    expect(parseChangesMode('grid', 'diagram')).toBe('grid')
    expect(parseChangesMode('swipe', 'diagram')).toBe('swipe')
    expect(parseChangesMode('scroll', 'diagram')).toBe('swipe')
    expect(parseChangesMode(null, 'diagram')).toBe('diagram')
  })
})
