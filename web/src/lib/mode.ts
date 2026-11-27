import type { Mode } from '@scout/shared'

export const MODE_PARAM = 'mode'

/** What the Files and test-run Review pages offer: cards one at a time, or the grid overview. */
export type ReviewMode = Exclude<Mode, 'scroll'>

/** `?mode=` value → review mode, defaulting to swipe (the retired `scroll` reads as swipe). */
export function parseMode(value: string | null | undefined): ReviewMode {
  return value === 'grid' ? 'grid' : 'swipe'
}

/** The Changes page's three views: the diagram of the change, the file grid, one file large (`swipe` is the stored word for File). */
export type ChangesMode = 'diagram' | 'grid' | 'swipe'

export const CHANGES_MODES: readonly ChangesMode[] = ['diagram', 'grid', 'swipe']

export const CHANGES_MODE_LABELS: Record<ChangesMode, string> = { diagram: 'Diagram', grid: 'Grid', swipe: 'File' }

/** `?mode=` on the Changes page: diagram or grid, anything else swipe (the retired `scroll` included); absent = `fallback`. */
export function parseChangesMode(value: string | null | undefined, fallback: ChangesMode): ChangesMode {
  if (value === null || value === undefined) return fallback
  return value === 'diagram' || value === 'grid' ? value : 'swipe'
}

/** The search string that switches to `mode` and keeps every other param (the commit scope). */
export function modeSearch(params: URLSearchParams, mode: Mode | 'diagram'): string {
  const next = new URLSearchParams(params)
  next.set(MODE_PARAM, mode)
  return `?${next.toString()}`
}

/** The PR Summary page: its cards stacked (Full, stored as scroll) or a tile per card (grid). */
export type PageMode = Extract<Mode, 'scroll' | 'grid'>

/** The mode `G` switches to: the grid, or back to the cards. */
export function toggledGridMode(mode: Mode): ReviewMode {
  return mode === 'grid' ? 'swipe' : 'grid'
}
