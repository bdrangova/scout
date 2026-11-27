import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { NoteCount } from './NoteCount'

describe('NoteCount', () => {
  it('shows nothing without notes', () => {
    const { container } = render(<NoteCount count={0} />)
    expect(container).toBeEmptyDOMElement()
  })

  it('names one note in the singular and several in the plural, in the tooltip too', () => {
    const { rerender } = render(<NoteCount count={1} />)
    expect(screen.getByRole('img', { name: '1 agent note' })).toHaveAttribute('title', '1 agent note')
    rerender(<NoteCount count={3} />)
    expect(screen.getByRole('img', { name: '3 agent notes' })).toHaveTextContent('3')
  })
})
