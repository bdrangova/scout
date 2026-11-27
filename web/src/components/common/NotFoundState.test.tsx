import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { describe, expect, it } from 'vitest'
import { NotFoundState } from './NotFoundState'

describe('NotFoundState', () => {
  it('says what is gone and offers one way back', () => {
    render(
      <MemoryRouter>
        <NotFoundState title="This page doesn't exist" backTo="/" backLabel="Work" />
      </MemoryRouter>,
    )
    expect(screen.getByText("This page doesn't exist")).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Back to Work' })).toHaveAttribute('href', '/')
  })
})
