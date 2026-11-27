import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { worktreeSummary } from '@/test/fixtures'
import { WorktreeStats } from './WorktreeStats'

const base = { id: 'aaaaaaaaaaaa', name: 'trial-bar' }

describe('WorktreeStats', () => {
  it('shows only the non-zero side of ahead and behind', () => {
    const { rerender } = render(<WorktreeStats worktree={worktreeSummary({ ...base, ahead: 2, behind: 0 })} />)
    expect(screen.getByText('2 ahead')).toBeInTheDocument()
    expect(screen.queryByText(/behind/)).not.toBeInTheDocument()
    rerender(<WorktreeStats worktree={worktreeSummary({ ...base, ahead: 0, behind: 3 })} />)
    expect(screen.getByText('3 behind')).toBeInTheDocument()
    expect(screen.queryByText(/ahead/)).not.toBeInTheDocument()
    rerender(<WorktreeStats worktree={worktreeSummary({ ...base, ahead: 1, behind: 1 })} />)
    expect(screen.getByText('1 ahead · 1 behind')).toBeInTheDocument()
  })

  it('shows nothing for a worktree level with its base and without changes', () => {
    const { container } = render(<WorktreeStats worktree={worktreeSummary({ ...base, ahead: 0, behind: 0, uncommitted: 0, pr: null, stats: { files: 0, additions: 0, deletions: 0 } })} />)
    expect(container).toBeEmptyDOMElement()
  })
})
