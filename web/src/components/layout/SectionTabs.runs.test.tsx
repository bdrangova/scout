import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { describe, expect, it } from 'vitest'
import { LinkedRunsContext } from '@/state/linked-runs-context'
import { sessionDetailFixture, testRunSummary } from '@/test/fixtures'
import { SectionTabs } from './SectionTabs'

function renderTabs(runs: number) {
  const list = Array.from({ length: runs }, (_, index) => testRunSummary({ id: `20261026-093${index}-run-bbb${index}`, title: `Run ${index}` }))
  render(
    <MemoryRouter initialEntries={['/s/x/evidence']}>
      <LinkedRunsContext.Provider value={{ runs: list, reload: () => {} }}>
        <SectionTabs detail={sessionDetailFixture} submit={{ openComments: 0, state: null }} />
      </LinkedRunsContext.Provider>
    </MemoryRouter>,
  )
}

describe('SectionTabs', () => {
  it('counts the captures and the linked test runs on the Evidence tab', () => {
    renderTabs(2)
    expect(screen.getByRole('link', { name: `Evidence ${sessionDetailFixture.evidence.length + 2}` })).toBeInTheDocument()
  })

  it('counts the captures alone without runs', () => {
    renderTabs(0)
    expect(screen.getByRole('link', { name: `Evidence ${sessionDetailFixture.evidence.length}` })).toBeInTheDocument()
  })
})
