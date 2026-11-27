import { vi } from 'vitest'

/** Makes `min-width: Npx` media queries answer for a window `width` px wide (other queries are false); undo with `vi.restoreAllMocks()`. */
export function mockViewportWidth(width: number): void {
  vi.spyOn(window, 'matchMedia').mockImplementation((query) => {
    const min = /min-width:\s*(\d+)px/.exec(query)
    return { matches: min ? width >= Number(min[1]) : false, media: query, onchange: null, addEventListener: () => {}, removeEventListener: () => {}, addListener: () => {}, removeListener: () => {}, dispatchEvent: () => false }
  })
}
