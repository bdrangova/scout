import type { TestRunSummary } from '@scout/shared'
import { useMemo, type ReactNode } from 'react'
import { apiGet } from '@/lib/api'
import { useAsync } from '@/lib/hooks'
import { useStoreEvents } from '@/lib/useStoreEvents'
import { LinkedRunsContext, type LinkedRunsState } from './linked-runs-context'

/**
 * `GET /api/sessions/:id/test-runs` for a development session: the runs shown in its Evidence tab and counted in the tab. Reloaded when a run
 * appears or goes, and when a listed run's review or index changes (its counts and status).
 */
export function LinkedRunsProvider({ sessionId, children }: { sessionId: string; children: ReactNode }) {
  const state = useAsync(`linked-runs:${sessionId}`, () => apiGet<TestRunSummary[]>(`/sessions/${encodeURIComponent(sessionId)}/test-runs`))
  const { data, error, reload } = state
  const listed = (id: string) => data?.some((run) => run.id === id) === true
  const reloadIfListed = (event: { sessionId: string }) => {
    if (listed(event.sessionId)) reload()
  }
  useStoreEvents({
    'session.added': () => reload(),
    'session.removed': () => reload(),
    'testrun.updated': reloadIfListed,
    'review.updated': reloadIfListed,
    'resolutions.updated': reloadIfListed,
  })
  // A failed lookup reads as no runs: the Evidence tab still shows its captures.
  const value = useMemo<LinkedRunsState>(() => ({ runs: error !== null && data === null ? [] : data, reload }), [data, error, reload])
  return <LinkedRunsContext.Provider value={value}>{children}</LinkedRunsContext.Provider>
}
