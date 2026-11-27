import { fireEvent, render, screen } from '@testing-library/react'
import type { ComponentProps } from 'react'
import { MemoryRouter } from 'react-router'
import { beforeEach, describe, expect, it } from 'vitest'
import { SessionContext } from '@/lib/session-context'
import { SESSION_ID, sessionDetailFixture } from '@/test/fixtures'
import { ModeToggle } from './ModeToggle'

function renderToggle(path: string, props: ComponentProps<typeof ModeToggle>) {
  render(
    <MemoryRouter initialEntries={[path]}>
      <SessionContext.Provider value={{ sessionId: SESSION_ID, detail: sessionDetailFixture, reload: () => {} }}>
        <ModeToggle {...props} />
      </SessionContext.Provider>
    </MemoryRouter>,
  )
}

describe('ModeToggle', () => {
  beforeEach(() => window.localStorage.clear())

  it('offers Grid and Full, in the order and with the keys of the other switches, and marks the current view', () => {
    renderToggle(`/s/${SESSION_ID}/evidence/f1?mode=grid`, { scope: 'findings', fullMode: 'swipe' })
    const group = screen.getByRole('group', { name: 'Findings view' })
    const links = group.querySelectorAll('a')
    expect([...links].map((link) => link.getAttribute('aria-label'))).toEqual(['Grid', 'Full'])
    expect([...links].map((link) => link.getAttribute('title'))).toEqual(['Grid (G)', 'Full (F)'])
    expect([...links].every((link) => link.querySelector('svg') !== null && link.textContent === link.getAttribute('aria-label') && link.querySelector('span.hidden.xl\\:inline') !== null)).toBe(true)
    expect(screen.getByRole('link', { name: 'Grid' })).toHaveAttribute('aria-current', 'true')
    expect(screen.getByRole('link', { name: 'Full' })).not.toHaveAttribute('aria-current')
    // The current finding is kept when switching.
    expect(screen.getByRole('link', { name: 'Full' })).toHaveAttribute('href', `/s/${SESSION_ID}/evidence/f1?mode=swipe`)
  })

  it('reads the retired ?mode=scroll as Full', () => {
    renderToggle(`/s/${SESSION_ID}/evidence/f1?mode=scroll`, { scope: 'findings', fullMode: 'swipe' })
    expect(screen.getByRole('link', { name: 'Full' })).toHaveAttribute('aria-current', 'true')
    expect(screen.getByRole('link', { name: 'Grid' })).toHaveAttribute('href', `/s/${SESSION_ID}/evidence/f1?mode=grid`)
  })

  it('stores Full as scroll on the Summary page', () => {
    renderToggle(`/s/${SESSION_ID}/summary?mode=grid`, { scope: 'summary', fullMode: 'scroll' })
    expect(screen.getByRole('group', { name: 'Summary view' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Full' })).toHaveAttribute('href', `/s/${SESSION_ID}/summary?mode=scroll`)
  })

  it('keeps the other params when switching', () => {
    renderToggle(`/s/${SESSION_ID}/evidence/f1?mode=swipe&commit=uncommitted`, { scope: 'findings', fullMode: 'swipe' })
    expect(screen.getByRole('link', { name: 'Grid' })).toHaveAttribute('href', `/s/${SESSION_ID}/evidence/f1?mode=grid&commit=uncommitted`)
  })

  it('remembers the choice for the page and the session, and opens on it with no ?mode=', () => {
    renderToggle(`/s/${SESSION_ID}/evidence/f1`, { scope: 'findings', fullMode: 'swipe' })
    expect(screen.getByRole('link', { name: 'Full' })).toHaveAttribute('aria-current', 'true')
    fireEvent.click(screen.getByRole('link', { name: 'Grid' }))
    expect(window.localStorage.getItem(`scout:view:findings:${SESSION_ID}`)).toBe('grid')
  })
})
