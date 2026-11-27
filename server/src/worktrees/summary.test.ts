import { describe, expect, it } from 'vitest'
import { defaultBranchOf, ticketOf } from './summary.ts'

describe('defaultBranchOf', () => {
  it('drops the remote from the base ref and is null without one', () => {
    expect(defaultBranchOf('origin/master')).toBe('master')
    expect(defaultBranchOf('main')).toBe('main')
    expect(defaultBranchOf(null)).toBeNull()
  })
})

describe('ticketOf', () => {
  it('reads the Jira key out of a branch name', () => {
    expect(ticketOf('qi-15472-foo')).toBe('QI-15472')
    expect(ticketOf('feature/no-key')).toBeNull()
    expect(ticketOf(null)).toBeNull()
  })
})
