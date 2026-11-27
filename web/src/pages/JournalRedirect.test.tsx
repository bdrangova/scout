import type { Journal } from '@scout/shared'
import { render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router'
import { describe, expect, it } from 'vitest'
import { JournalContext } from '@/state/journal-context'
import { SESSION_ID } from '@/test/fixtures'
import { makeEntry, makeJournal } from '@/test/journal'
import { JournalRedirect } from './JournalRedirect'

function Where() {
  const { pathname, search } = useLocation()
  return <output data-testid="where">{pathname + search}</output>
}

function renderRedirect(journal: Journal | null, loading = false) {
  render(
    <MemoryRouter initialEntries={[`/s/${SESSION_ID}/journal`]}>
      <JournalContext.Provider value={{ journal, loading, error: null, reload: () => {} }}>
        <Routes>
          <Route path="/s/:id/journal" element={<JournalRedirect />} />
          <Route path="*" element={<Where />} />
        </Routes>
      </JournalContext.Provider>
    </MemoryRouter>,
  )
}

describe('JournalRedirect', () => {
  it('sends the old journal route to the Agent notes document of Spec when the session has notes', () => {
    renderRedirect(makeJournal([makeEntry('n1', { file: null })]))
    expect(screen.getByTestId('where')).toHaveTextContent(`/s/${SESSION_ID}/spec?doc=notes`)
  })

  it('sends it to Spec alone when there are only file notes, or none', () => {
    renderRedirect(makeJournal([makeEntry('n1', { file: 'a.ts' })]))
    expect(screen.getByTestId('where')).toHaveTextContent(`/s/${SESSION_ID}/spec`)
    expect(screen.getByTestId('where')).not.toHaveTextContent('doc=')
  })

  it('waits for the journal to load before choosing', () => {
    renderRedirect(null, true)
    expect(screen.queryByTestId('where')).not.toBeInTheDocument()
  })
})
