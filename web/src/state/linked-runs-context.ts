import type { TestRunSummary } from '@scout/shared'
import { createContext, useContext } from 'react'

export interface LinkedRunsState {
  /** The test runs of the same work as the open development session, newest first; null until the first answer. */
  runs: readonly TestRunSummary[] | null
  reload: () => void
}

/** Where no provider is mounted (a PR review, a test run, a widget in a test) there are no linked runs. */
export const NO_LINKED_RUNS: LinkedRunsState = { runs: [], reload: () => {} }

export const LinkedRunsContext = createContext<LinkedRunsState>(NO_LINKED_RUNS)

export function useLinkedRuns(): LinkedRunsState {
  return useContext(LinkedRunsContext)
}
