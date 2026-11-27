import type { TestRunDetail } from '@scout/shared'
import { describe, expect, it } from 'vitest'
import { splitOverview } from './run-overview'

type Index = TestRunDetail['index']

function indexWith(overview: Index['overview']): Index {
  return { overview } as Index
}

describe('splitOverview', () => {
  it('gives the environment, the plan files and the summary their own place and leaves the rest as documents', () => {
    const overview = splitOverview(
      indexWith([
        { type: 'markdown', title: 'Summary', markdown: 'One failed.' },
        { type: 'key-value', title: 'Environment', items: [{ key: 'Build', value: 'local' }] },
        { type: 'key-value', title: 'Versions', items: [{ key: 'Node', value: '22' }] },
        {
          type: 'links',
          title: 'Related',
          items: [
            { label: 'Test plan', ref: 'plan:test-plan.md' },
            { label: 'Docs', url: 'https://example.com' },
          ],
        },
        { type: 'stats', title: 'Results', items: [] },
        { type: 'unsupported', originalType: 'chart', reason: 'unknown-type', original: { type: 'chart' } },
      ]),
    )
    expect(overview.environment).toEqual([{ key: 'Build', value: 'local' }])
    expect(overview.plans).toEqual([{ fileRef: 'plan:test-plan.md', title: 'Test plan' }])
    expect(overview.others.map((panel) => panel.type)).toEqual(['key-value', 'links', 'stats', 'unsupported'])
    expect(overview.others[1]).toMatchObject({ items: [{ label: 'Docs' }] })
  })

  it('drops a links panel whose items were all plan files', () => {
    const overview = splitOverview(indexWith([{ type: 'links', items: [{ label: 'Plan', ref: 'plan:a.md' }] }]))
    expect(overview.plans).toHaveLength(1)
    expect(overview.others).toEqual([])
  })
})
