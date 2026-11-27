import type { ExtraItem, SpecItem } from '@scout/shared'
import { describe, expect, it } from 'vitest'
import { makeEntry, makeJournal } from '@/test/journal'
import { documentSearch, documentSubtitle, documentTarget, documentTitle, NOTES_KEY, sessionNotes, specDocuments } from './spec-docs'

const spec: SpecItem[] = [
  { path: 'plan.md', type: 'markdown', title: 'Plan', url: null, sourcePath: null, capturedAt: null },
  { path: 'jira.md', type: 'jira', title: 'QI-1: Bar', url: null, sourcePath: null, capturedAt: null },
]
const extras: ExtraItem[] = [{ path: 'architecture.md', type: 'markdown', title: 'Architecture' }]

describe('specDocuments', () => {
  it('lists tickets, then the other spec sources, then extras, then the agent notes when there are session-level ones', () => {
    const journal = makeJournal([makeEntry('n1', { file: null }), makeEntry('f1', { file: 'a.ts' })])
    expect(specDocuments(spec, extras, journal).map((doc) => doc.key)).toEqual(['spec:jira.md', 'spec:plan.md', 'extra:architecture.md', NOTES_KEY])
  })

  it('has no notes document for file notes only, or no journal', () => {
    expect(specDocuments(spec, extras, makeJournal([makeEntry('f1', { file: 'a.ts' })])).map((doc) => doc.key)).not.toContain(NOTES_KEY)
    expect(specDocuments(spec, [], null)).toHaveLength(2)
  })

  it('keeps a spec file and an extra with the same path apart', () => {
    const keys = specDocuments([spec[0]!], [{ path: 'plan.md', type: 'markdown', title: 'Plan too' }], null).map((doc) => doc.key)
    expect(new Set(keys).size).toBe(2)
  })
})

describe('document helpers', () => {
  const [jira, , extra, notes] = specDocuments(spec, extras, makeJournal([makeEntry('n1', { file: null })]))

  it('files comments under the spec or extras path, and none under the notes', () => {
    expect(documentTarget(jira!)).toEqual({ kind: 'spec', ref: 'jira.md' })
    expect(documentTarget(extra!)).toEqual({ kind: 'extra', ref: 'architecture.md' })
    expect(documentTarget(notes!)).toBeNull()
  })

  it('titles the notes "Agent notes" and a ticket by its kind', () => {
    expect(documentTitle(notes!)).toBe('Agent notes')
    expect(documentSubtitle(jira!)).toBe('Jira ticket')
    expect(documentSubtitle(extra!)).toBe('architecture.md')
  })

  it('builds the link to a document', () => {
    expect(documentSearch('extra:architecture.md')).toBe('?doc=extra%3Aarchitecture.md')
  })

  it('counts only session-level notes', () => {
    expect(sessionNotes(makeJournal([makeEntry('n1', { file: null }), makeEntry('f1', { file: 'a.ts' })]))).toHaveLength(1)
    expect(sessionNotes(null)).toEqual([])
  })
})
