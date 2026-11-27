import { render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router'
import { describe, expect, it } from 'vitest'
import { SESSION_ID } from '@/test/fixtures'
import { RunPageRedirect } from './RunPageRedirect'

function Where() {
  const { pathname, search } = useLocation()
  return <output data-testid="where">{pathname + search}</output>
}

function renderAt(page: string, search = '') {
  render(
    <MemoryRouter initialEntries={[`/t/${SESSION_ID}/${page}${search}`]}>
      <Routes>
        <Route path="/t/:id/overview" element={<RunPageRedirect page="overview" />} />
        <Route path="/t/:id/gaps" element={<RunPageRedirect page="gaps" />} />
        <Route path="/t/:id/data-setup" element={<RunPageRedirect page="data-setup" />} />
        <Route path="/t/:id/logs" element={<RunPageRedirect page="logs" />} />
        <Route path="/t/:id/submit" element={<RunPageRedirect page="submit" />} />
        <Route path="*" element={<Where />} />
      </Routes>
    </MemoryRouter>,
  )
}

describe('RunPageRedirect', () => {
  it.each([
    ['overview', 'summary'],
    ['gaps', 'bugs'],
    ['data-setup', 'data'],
    ['logs', 'logs'],
  ])('%s opens Review with Run details on %s', (page, section) => {
    renderAt(page)
    expect(screen.getByTestId('where').textContent).toBe(`/t/${SESSION_ID}/review?details=${section}`)
  })

  it('keeps a deep link to a bug or a log', () => {
    renderAt('gaps', '?item=bug%3Ax')
    expect(screen.getByTestId('where').textContent).toBe(`/t/${SESSION_ID}/review?item=bug%3Ax&details=bugs`)
  })

  it('opens Review with the Send sheet for Submit, keeping what a send left', () => {
    renderAt('submit', '?pending=1&target=new')
    expect(screen.getByTestId('where').textContent).toBe(`/t/${SESSION_ID}/review?pending=1&target=new&send=1`)
  })
})
