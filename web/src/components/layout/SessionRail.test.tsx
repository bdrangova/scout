import { fireEvent, screen, within } from '@testing-library/react'
import { beforeEach, describe, expect, it } from 'vitest'
import { SESSION_ID } from '@/test/fixtures'
import { renderShell } from '@/test/render-shell'
import { RailSection } from './RailSlot'

const rail = () => screen.getByRole('complementary', { name: 'Session panel' })

describe('SessionRail', () => {
  beforeEach(() => window.localStorage.clear())

  describe('visibility', () => {
    it('is hidden by the edge handle (not a bar button) and the choice is remembered', () => {
      const { bar } = renderShell(`/s/${SESSION_ID}/spec`)
      expect(within(bar).queryByRole('button', { name: 'Hide sidebar' })).not.toBeInTheDocument()
      const hide = screen.getByRole('button', { name: 'Hide sidebar' })
      expect(hide).toHaveAttribute('aria-controls', 'session-rail')
      expect(rail().closest('[data-slot="rail-wrap"]')).toContainElement(hide)
      fireEvent.click(hide)
      expect(screen.queryByRole('complementary', { name: 'Session panel' })).not.toBeInTheDocument()
      expect(window.localStorage.getItem('scout:rail')).toBe('closed')
      // The handle stays, on the left edge, to bring the rail back.
      const show = screen.getByRole('button', { name: 'Show sidebar' })
      expect(show).toHaveAttribute('aria-expanded', 'false')
      fireEvent.click(show)
      expect(rail()).toBeInTheDocument()
      fireEvent.click(screen.getByRole('button', { name: 'Hide sidebar' }))
      expect(within(bar).getByRole('region', { name: 'Review progress' })).toHaveTextContent('0 of 6 reviewed')
    })

    it('starts closed when it was left closed, with the handle to open it', () => {
      window.localStorage.setItem('scout:rail', 'closed')
      renderShell(`/s/${SESSION_ID}/files`)
      expect(screen.queryByRole('complementary', { name: 'Session panel' })).not.toBeInTheDocument()
      expect(screen.getByRole('button', { name: 'Show sidebar' })).toBeInTheDocument()
    })
  })

  describe('section block', () => {
    it('holds only what the page puts in a RailSection: no identity, no review state, no density button', () => {
      renderShell(`/s/${SESSION_ID}/spec`, {
        page: (
          <RailSection>
            <p>Spec sources</p>
          </RailSection>
        ),
      })
      expect(within(rail()).getByText('Spec sources')).toBeInTheDocument()
      expect(within(rail()).queryByRole('group', { name: 'Tickets' })).not.toBeInTheDocument()
      expect(within(rail()).queryByRole('region', { name: 'Review state' })).not.toBeInTheDocument()
      expect(within(rail()).queryByRole('button', { name: /session details/ })).not.toBeInTheDocument()
    })

    it('leaves the slot empty when the page has no block', () => {
      renderShell(`/s/${SESSION_ID}/spec`)
      expect(rail().querySelector('[data-slot="rail-section-slot"]')).toBeEmptyDOMElement()
    })

    it('renders nothing while the rail is closed', () => {
      window.localStorage.setItem('scout:rail', 'closed')
      renderShell(`/s/${SESSION_ID}/spec`, {
        page: (
          <RailSection>
            <p>Spec sources</p>
          </RailSection>
        ),
      })
      expect(screen.queryByText('Spec sources')).not.toBeInTheDocument()
    })
  })
})
