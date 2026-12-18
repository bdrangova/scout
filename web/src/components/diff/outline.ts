import type { FileOutline, OutlineItem, PatchLine } from '@scout/shared'
import { createContext, useContext } from 'react'
import { apiGet } from '@/lib/api'
import { useAsync } from '@/lib/hooks'
import { fileOutlinePath } from '@/lib/paths'

/** The folded functions of the card's file: their first and last new-side lines. The first line stays visible. */
export interface FoldRange {
  start: number
  end: number
  name: string
}

export interface FoldValue {
  folded: readonly FoldRange[]
  unfold: (start: number) => void
}

/** Provided by the file card around its diff; absent where nothing folds. */
export const FoldContext = createContext<FoldValue | null>(null)

export function useFolds(): FoldValue | null {
  return useContext(FoldContext)
}

/** The extensions the server parses (JS/TS); other files get no outline request. */
const OUTLINE_EXT = /\.(?:[cm]?[jt]s|[jt]sx)$/i

export function useFileOutline(sessionId: string, path: string, fingerprint: string, enabled: boolean) {
  return useAsync<FileOutline>(enabled && OUTLINE_EXT.test(path) ? `outline:${sessionId}:${path}:${fingerprint}` : null, () => apiGet<FileOutline>(fileOutlinePath(sessionId, path)))
}

/** A function worth folding: more than its own first line. */
export const foldable = (item: OutlineItem): boolean => item.end > item.start

/** The ranges "Fold unchanged" folds: every unchanged function or class longer than one line, outermost only. */
export function unchangedRanges(items: readonly OutlineItem[]): FoldRange[] {
  const ranges: FoldRange[] = []
  for (const item of items) {
    if (item.change !== 'unchanged' || !foldable(item)) continue
    if (ranges.some((r) => item.start >= r.start && item.end <= r.end)) continue
    ranges.push({ start: item.start, end: item.end, name: item.name })
  }
  return ranges
}

/**
 * CSS that hides the folded lines inside the diff's shadow root: every new-side line after a fold's first one up to its last, and the
 * deleted lines that sit between them. Rows carry their number (deletions their old number, typed `change-deletion`).
 */
export function foldCss(folded: readonly FoldRange[], rows: readonly PatchLine[]): string {
  if (folded.length === 0) return ''
  const inside = (line: number) => folded.some((r) => line > r.start && line <= r.end)
  const newLines: number[] = []
  for (const r of folded) for (let line = r.start + 1; line <= r.end; line++) newLines.push(line)
  const oldLines: number[] = []
  let lastNew = 0
  for (const row of rows) {
    if (row.new !== null) lastNew = row.new
    else if (row.old !== null && inside(lastNew + 1)) oldLines.push(row.old)
  }
  // The code row carries `data-line`, its gutter number `data-column-number`: both go, or the gutter drifts out of step.
  const selectors = ['data-line', 'data-column-number'].flatMap((attr) => [
    ...newLines.map((n) => `[${attr}="${n}"]:not([data-line-type="change-deletion"])`),
    ...oldLines.map((n) => `[${attr}="${n}"][data-line-type="change-deletion"]`),
  ])
  return selectors.length === 0 ? '' : `${selectors.join(',')}{display:none !important}`
}
