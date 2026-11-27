import { beforeEach, describe, expect, it } from 'vitest'
import { changesModeOf, rememberChangesMode, rememberedChangesMode } from './changes-mode'

const params = (search: string) => new URLSearchParams(search)

describe('changes mode', () => {
  beforeEach(() => window.localStorage.clear())

  it('opens a session never opened before on the Diagram', () => {
    expect(rememberedChangesMode('s1')).toBeNull()
    expect(changesModeOf(params(''), '', 's1')).toBe('diagram')
  })

  it('remembers the view per session', () => {
    rememberChangesMode('s1', 'grid')
    rememberChangesMode('s2', 'swipe')
    expect(changesModeOf(params(''), '', 's1')).toBe('grid')
    expect(changesModeOf(params(''), '', 's2')).toBe('swipe')
    expect(changesModeOf(params(''), '', 's3')).toBe('diagram')
  })

  it('lets an explicit ?mode= win over the remembered view, the retired scroll reading as File', () => {
    rememberChangesMode('s1', 'grid')
    expect(changesModeOf(params('mode=diagram'), '', 's1')).toBe('diagram')
    expect(changesModeOf(params('mode=swipe'), '', 's1')).toBe('swipe')
    expect(changesModeOf(params('mode=scroll'), '', 's1')).toBe('swipe')
  })

  it('opens a file deep link in the File view whatever was remembered', () => {
    rememberChangesMode('s1', 'diagram')
    expect(changesModeOf(params(''), 'src/a.ts', 's1')).toBe('swipe')
    expect(changesModeOf(params('mode=grid'), 'src/a.ts', 's1')).toBe('grid')
  })

  it('ignores a stored value it does not know', () => {
    window.localStorage.setItem('scout:changes-mode:s1', 'scroll')
    expect(rememberedChangesMode('s1')).toBeNull()
  })

  it('survives a browser that refuses storage', () => {
    const original = Storage.prototype.getItem
    Storage.prototype.getItem = () => {
      throw new Error('blocked')
    }
    try {
      expect(changesModeOf(params(''), '', 's1')).toBe('diagram')
    } finally {
      Storage.prototype.getItem = original
    }
  })
})
