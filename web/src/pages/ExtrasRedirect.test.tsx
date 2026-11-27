import { render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router'
import { describe, expect, it } from 'vitest'
import { JournalContext } from '@/state/journal-context'
import { SESSION_ID } from '@/test/fixtures'
import { makeEntry, makeJournal } from '@/test/journal'
import { ExtrasRedirect } from './ExtrasRedirect'

function Where() {
  const { pathname, search } = useLocation()
  return <output data-testid="where">{pathname + search}</output>
}

function renderAt(search: string) {
  render(
    <MemoryRouter initialEntries={[`/s/${SESSION_ID}/extras${search}`]}>
      <JournalContext.Provider value={{ journal: makeJournal([makeEntry('n1', { file: null })]), loading: false, error: null, reload: () => {} }}>
        <Routes>
          <Route path="/s/:id/extras" element={<ExtrasRedirect />} />
          <Route path="*" element={<Where />} />
        </Routes>
      </JournalContext.Provider>
    </MemoryRouter>,
  )
}

describe('ExtrasRedirect', () => {
  it('sends the old Extras route to Spec', () => {
    renderAt('')
    expect(screen.getByTestId('where').textContent).toBe(`/s/${SESSION_ID}/spec`)
  })

  it('keeps a deep link to an item and the old grid mode', () => {
    renderAt('?doc=extra%3Aarchitecture.md&mode=grid')
    expect(screen.getByTestId('where').textContent).toBe(`/s/${SESSION_ID}/spec?doc=extra%3Aarchitecture.md&mode=grid`)
  })

  it('sends the old journal view of Extras to the Agent notes document', () => {
    renderAt('?tab=journal')
    expect(screen.getByTestId('where').textContent).toBe(`/s/${SESSION_ID}/spec?doc=notes`)
  })
})
