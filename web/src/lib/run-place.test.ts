import { describe, expect, it } from 'vitest'
import { embeddedRunPlace } from './run-place'

const place = embeddedRunPlace('dev-1', 'run-1', 's2-fail')

describe('embeddedRunPlace', () => {
  it('links a scenario inside the Evidence tab of the workspace', () => {
    expect(place.scenarioId).toBe('s2-fail')
    expect(place.link()).toBe('/s/dev-1/evidence?run=run-1')
    expect(place.link('s1-pass')).toBe('/s/dev-1/evidence?run=run-1&scenario=s1-pass')
  })

  it('keeps the other parameters when it moves to a scenario, and drops the scenario for none', () => {
    expect(place.to('s1-pass', '?mode=grid&run=run-1&scenario=s2-fail')).toEqual({ pathname: '/s/dev-1/evidence', search: '?mode=grid&run=run-1&scenario=s1-pass' })
    expect(place.to(undefined, '?mode=grid&scenario=s2-fail')).toEqual({ pathname: '/s/dev-1/evidence', search: '?mode=grid&run=run-1' })
  })

  it('moves the Send sheet targets of the run into the tab, a bug or log landing on its item', () => {
    expect(place.resolve?.('../review/s1-pass')).toBe('/s/dev-1/evidence?run=run-1&scenario=s1-pass')
    expect(place.resolve?.('../review')).toBe('/s/dev-1/evidence?run=run-1')
    expect(place.resolve?.('../gaps?item=bug%3Ax')).toBe('/s/dev-1/evidence?run=run-1&details=bugs&item=bug%3Ax')
    expect(place.resolve?.('../logs?item=run%3Alogs%2Frun.log')).toBe('/s/dev-1/evidence?run=run-1&details=logs&item=run%3Alogs%2Frun.log')
    expect(place.resolve?.('../files/a.ts')).toBeNull()
  })
})
