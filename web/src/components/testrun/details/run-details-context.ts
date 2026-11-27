import { createContext, useContext } from 'react'
import type { DetailsSection } from '@/lib/run-details'

export interface RunDetailsState {
  /** The open section; null while the sheet is closed. */
  section: DetailsSection | null
  /** The bug (`bug:slug`), gap (`gap:id`) or log (its path) the section lands on. */
  item: string | null
  /** The log excerpt's lines. */
  lines: { from: number; to: number } | null
  open: (section: DetailsSection, item?: string, lines?: { from: number; to: number }) => void
  close: () => void
}

export const RunDetailsContext = createContext<RunDetailsState | null>(null)

/** The Run details sheet's state (kept in the URL); null where a session has no such sheet (everything but a test run). */
export function useRunDetails(): RunDetailsState | null {
  return useContext(RunDetailsContext)
}
