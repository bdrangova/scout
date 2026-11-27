import { render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router'
import { describe, expect, it } from 'vitest'
import { SESSION_ID } from '@/test/fixtures'
import { SubmitRedirect } from './SubmitRedirect'

function Where() {
  const { pathname, search } = useLocation()
  return <output data-testid="where">{pathname + search}</output>
}

function renderAt(search: string) {
  render(
    <MemoryRouter initialEntries={[`/s/${SESSION_ID}/submit${search}`]}>
      <Routes>
        <Route path="/s/:id/submit" element={<SubmitRedirect />} />
        <Route path="*" element={<Where />} />
      </Routes>
    </MemoryRouter>,
  )
}

describe('SubmitRedirect', () => {
  it('opens Changes with the Send sheet open', () => {
    renderAt('')
    expect(screen.getByTestId('where').textContent).toBe(`/s/${SESSION_ID}/files?send=1`)
  })

  it('keeps what a send left in the URL', () => {
    renderAt('?pending=1&target=new')
    expect(screen.getByTestId('where').textContent).toBe(`/s/${SESSION_ID}/files?pending=1&target=new&send=1`)
  })
})
