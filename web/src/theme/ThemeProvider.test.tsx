import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ThemeProvider } from './ThemeProvider'
import { ThemeToggle } from './ThemeToggle'
import { THEME_STORAGE_KEY } from './theme'

function mockMatchMedia(dark: boolean) {
  vi.stubGlobal(
    'matchMedia',
    vi.fn().mockReturnValue({
      matches: dark,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    }),
  )
}

describe('ThemeProvider', () => {
  beforeEach(() => {
    window.localStorage.clear()
    document.documentElement.classList.remove('dark')
  })
  afterEach(() => {
    document.getElementById('scout-favicon')?.remove()
    vi.unstubAllGlobals()
  })

  it('follows prefers-color-scheme when the setting is system', async () => {
    mockMatchMedia(true)
    render(
      <ThemeProvider>
        <ThemeToggle />
      </ThemeProvider>,
    )
    expect(document.documentElement).toHaveClass('dark')
    const toggle = screen.getByRole('button', { name: 'Theme: System' })
    expect(toggle).not.toHaveAttribute('title')
    await userEvent.setup().hover(toggle)
    expect(await screen.findByText('Theme: System (click for Light)', undefined, { timeout: 2000 })).toBeInTheDocument()
  })

  it('persists an explicit choice and applies .dark on <html>', async () => {
    mockMatchMedia(false)
    const user = userEvent.setup()
    render(
      <ThemeProvider>
        <ThemeToggle />
      </ThemeProvider>,
    )
    expect(document.documentElement).not.toHaveClass('dark')
    // System (light here) -> Light -> Dark -> System: one button cycles the setting.
    await user.click(screen.getByRole('button', { name: 'Theme: System' }))
    expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBe('light')
    await user.click(screen.getByRole('button', { name: 'Theme: Light' }))
    expect(document.documentElement).toHaveClass('dark')
    expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBe('dark')
    await user.click(screen.getByRole('button', { name: 'Theme: Dark' }))
    expect(document.documentElement).not.toHaveClass('dark')
    expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBe('system')
  })

  it('reads the stored setting on mount', () => {
    mockMatchMedia(false)
    window.localStorage.setItem(THEME_STORAGE_KEY, 'dark')
    render(
      <ThemeProvider>
        <ThemeToggle />
      </ThemeProvider>,
    )
    expect(document.documentElement).toHaveClass('dark')
  })

  it('keeps the favicon in sync with explicit and system themes', async () => {
    mockMatchMedia(true)
    const icon = document.createElement('link')
    icon.id = 'scout-favicon'
    icon.rel = 'icon'
    document.head.appendChild(icon)
    const user = userEvent.setup()
    render(<ThemeProvider><ThemeToggle /></ThemeProvider>)
    expect(icon).toHaveAttribute('href', '/brand/scout-favicon-dark.svg')
    await user.click(screen.getByRole('button', { name: 'Theme: System' }))
    expect(icon).toHaveAttribute('href', '/brand/scout-favicon.svg')
    await user.click(screen.getByRole('button', { name: 'Theme: Light' }))
    expect(icon).toHaveAttribute('href', '/brand/scout-favicon-dark.svg')
    await user.click(screen.getByRole('button', { name: 'Theme: Dark' }))
    expect(icon).toHaveAttribute('href', '/brand/scout-favicon-dark.svg')
  })

})
