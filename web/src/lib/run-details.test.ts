import { describe, expect, it } from 'vitest'
import { detailsParams, detailsSectionOf, parseLines, runResultLine } from './run-details'

describe('runResultLine', () => {
  it('names only the statuses present, in a fixed order', () => {
    const statuses = ['fail', 'pass', 'blocked', 'gap', 'fail', 'pass'] as const
    expect(runResultLine(statuses.map((status) => ({ status })))).toBe('2 pass · 2 fail · 1 gap · 1 blocked')
  })

  it('is empty without scenarios', () => {
    expect(runResultLine([])).toBe('')
  })
})

describe('details params', () => {
  it('reads the section, an unknown one as the summary, none as closed', () => {
    expect(detailsSectionOf(new URLSearchParams('details=logs'))).toBe('logs')
    expect(detailsSectionOf(new URLSearchParams('details=nope'))).toBe('summary')
    expect(detailsSectionOf(new URLSearchParams(''))).toBeNull()
  })

  it('opens a section on an item and drops the previous item, keeping other params', () => {
    const params = new URLSearchParams('mode=grid&details=bugs&item=bug:a')
    expect(detailsParams(params, 'logs', 'run:logs/run.log', '5-9').toString()).toBe('mode=grid&details=logs&item=run%3Alogs%2Frun.log&lines=5-9')
    expect(detailsParams(params, null).toString()).toBe('mode=grid')
  })

  it('parses excerpt lines', () => {
    expect(parseLines('5-9')).toEqual({ from: 5, to: 9 })
    expect(parseLines('9-5')).toBeNull()
    expect(parseLines(null)).toBeNull()
  })
})
