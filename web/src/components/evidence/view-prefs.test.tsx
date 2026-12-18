import type { EvidenceItem } from '@scout/shared'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { shownPath } from '@/components/testrun/compare/media-items'
import { resetViewPrefs } from '@/lib/view-prefs'
import { EvidenceGrid } from './EvidenceGrid'
import { ImageViewer } from './ImageViewer'

beforeEach(() => {
  window.localStorage.clear()
  resetViewPrefs()
})

describe('Markings switch', () => {
  it('swaps to the clean copy, remembers the choice, and only shows when a clean copy exists', async () => {
    const user = userEvent.setup()
    const { unmount } = render(<ImageViewer src="/marked.png" cleanSrc="/clean.png" alt="Shot" />)
    expect(screen.getByRole('img', { name: 'Shot' })).toHaveAttribute('src', '/marked.png')
    await user.click(screen.getByRole('button', { name: /Markings on/ }))
    expect(screen.getByRole('img', { name: 'Shot' })).toHaveAttribute('src', '/clean.png')
    expect(window.localStorage.getItem('scout:markings')).toBe('hidden')
    unmount()
    resetViewPrefs()
    render(<ImageViewer src="/marked.png" cleanSrc="/clean.png" alt="Again" />)
    expect(screen.getByRole('img', { name: 'Again' })).toHaveAttribute('src', '/clean.png')
    expect(shownPath({ kind: 'image', path: 'run:a.png', clean: 'run:raw/a.png' }, false)).toBe('run:raw/a.png')
    expect(shownPath({ kind: 'image', path: 'run:a.png' }, false)).toBe('run:a.png')
  })

  it('has no switch without a clean copy, and offers Fit, Fit width and Actual size', () => {
    render(<ImageViewer src="/a.png" alt="Plain" />)
    expect(screen.queryByRole('button', { name: /Markings/ })).toBeNull()
    for (const name of ['Fit to view', 'Fit width', 'Actual size']) expect(screen.getByRole('button', { name })).toBeInTheDocument()
  })
})

describe('Tile size', () => {
  it('changes the grid tiles and is remembered', async () => {
    const user = userEvent.setup()
    render(<EvidenceGrid items={[] as EvidenceItem[]} sessionId="s" onOpen={vi.fn()} />)
    const grid = screen.getByRole('list', { name: 'All evidence' })
    expect(grid).toHaveAttribute('data-thumb-size', 'medium')
    await user.click(screen.getByRole('button', { name: 'Large tiles' }))
    expect(grid).toHaveAttribute('data-thumb-size', 'large')
    expect(grid.style.gridTemplateColumns).toContain('345px')
    expect(window.localStorage.getItem('scout:thumb-size')).toBe('large')
  })
})
