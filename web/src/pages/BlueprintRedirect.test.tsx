import { render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router'
import { describe, expect, it } from 'vitest'
import { SESSION_ID } from '@/test/fixtures'
import { BlueprintRedirect } from './BlueprintRedirect'

function Where() {
  const { pathname, search } = useLocation()
  return <output data-testid="where">{pathname + search}</output>
}

function redirect(from: string) {
  render(
    <MemoryRouter initialEntries={[from]}>
      <Routes>
        <Route path="/s/:id/blueprint" element={<BlueprintRedirect />} />
        <Route path="*" element={<Where />} />
      </Routes>
    </MemoryRouter>,
  )
  return screen.getByTestId('where').textContent
}

describe('BlueprintRedirect', () => {
  it('sends the old Blueprint route to the Diagram view of Changes', () => {
    expect(redirect(`/s/${SESSION_ID}/blueprint`)).toBe(`/s/${SESSION_ID}/files?mode=diagram`)
  })

  it('keeps the grouping view and the diagram it named', () => {
    expect(redirect(`/s/${SESSION_ID}/blueprint?view=feature&at=pkg:@feature/top-bar`)).toBe(`/s/${SESSION_ID}/files?view=feature&at=pkg%3A%40feature%2Ftop-bar&mode=diagram`)
  })

  it('opens an old card link (?file=) on that file in the File view', () => {
    expect(redirect(`/s/${SESSION_ID}/blueprint?at=pkg:a&file=src/app.ts`)).toBe(`/s/${SESSION_ID}/files/src/app.ts?at=pkg%3Aa&mode=swipe`)
  })

  it('keeps the picked files\' cards (?file= with ?sel=) on the diagram', () => {
    expect(redirect(`/s/${SESSION_ID}/blueprint?file=a.ts&sel=k1`)).toBe(`/s/${SESSION_ID}/files?file=a.ts&sel=k1&mode=diagram`)
  })
})
