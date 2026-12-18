import type { ArchivedSession, SessionListItem, WorktreeListResponse } from '@scout/shared'
import { useEffect, useMemo, useRef } from 'react'
import { toast } from 'sonner'
import { archiveErrorMessage, unarchiveSession } from '@/lib/archive'
import { useArchivedSessions, useSessionList } from '@/lib/hooks'
import { useHiddenIds } from '@/lib/useHiddenIds'
import { useStoreEvents } from '@/lib/useStoreEvents'
import { buildWork, matchesWorkFilter, type WorkFilter, type WorkRow } from '@/lib/work'
import { useWorktrees } from './useWorktrees'

/** Store events are coalesced for this long before the lists are refetched. */
export const WORK_REFRESH_DEBOUNCE_MS = 300

export interface WorkView {
  /** The worktree list answer (folders, errors); null until there is one. */
  data: WorktreeListResponse | null
  /** Every row, main checkouts first; empty until `data` and the sessions are both there. */
  rows: readonly WorkRow[]
  /** Every live session (also the ones no row placed); empty until loaded. */
  sessions: readonly SessionListItem[]
  /** Rows per pill (`archived` counts archived sessions). */
  counts: Record<WorkFilter, number>
  archived: readonly ArchivedSession[]
  /** Nothing to show yet (no saved copy and no answer). */
  loading: boolean
  /** A load is in flight (the first, or a refresh while the saved copy shows). */
  busy: boolean
  error: Error | null
  archivedError: Error | null
  /** Reloads the worktrees, the live sessions and the archived ones. */
  refresh: () => void
  reloadArchived: () => void
  unarchive: (session: ArchivedSession) => Promise<void>
  /** Hides an archived row at once (after a permanent delete). */
  hideArchived: (id: string) => void
}

/**
 * Everything the Work page shows: the worktrees, every live session and the archived ones, the rows built from them, and the debounced
 * refetch that follows any store event (no polling).
 */
export function useWork(): WorkView {
  const worktrees = useWorktrees()
  const live = useSessionList()
  const archivedList = useArchivedSessions()
  const [hiddenArchived, hideArchived] = useHiddenIds(archivedList.archived)
  const timer = useRef<number | null>(null)

  const reloadWorktrees = worktrees.reload
  const reloadLive = live.reload
  const reloadArchived = archivedList.reload
  const refresh = () => {
    reloadWorktrees()
    reloadLive()
    reloadArchived()
  }
  const scheduleRefresh = () => {
    if (timer.current !== null) window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => {
      timer.current = null
      refresh()
    }, WORK_REFRESH_DEBOUNCE_MS)
  }
  useStoreEvents({
    'session.added': scheduleRefresh,
    'session.updated': scheduleRefresh,
    'session.removed': scheduleRefresh,
    'review.updated': scheduleRefresh,
    'tree.updated': scheduleRefresh,
    'resolutions.updated': scheduleRefresh,
    'testrun.updated': scheduleRefresh,
  })
  useEffect(
    () => () => {
      if (timer.current !== null) window.clearTimeout(timer.current)
    },
    [],
  )

  async function unarchive(session: ArchivedSession) {
    try {
      await unarchiveSession(session.id)
      hideArchived(session.id)
      refresh()
      toast.success('Session restored', { description: session.title })
    } catch (err) {
      toast.error("Couldn't restore the session", { description: archiveErrorMessage(err) })
    }
  }

  const archived = (archivedList.archived ?? []).filter((item) => !hiddenArchived.has(item.id))
  const rows = useMemo(() => (worktrees.data && live.sessions ? buildWork(worktrees.data, live.sessions).rows : []), [worktrees.data, live.sessions])
  const rowCount = (filter: WorkFilter) => rows.filter((row) => matchesWorkFilter(row, filter)).length
  const counts: Record<WorkFilter, number> = {
    all: rows.length,
    'needs-me': rowCount('needs-me'),
    development: rowCount('development'),
    tests: rowCount('tests'),
    'pr-reviews': rowCount('pr-reviews'),
    merged: rowCount('merged'),
    archived: archived.length,
  }

  return {
    data: worktrees.data,
    rows,
    sessions: live.sessions ?? [],
    counts,
    archived,
    loading: worktrees.data === null || live.sessions === null,
    busy: worktrees.busy || live.busy || archivedList.busy,
    // A failed reload keeps the saved copy on screen; the error page is only for an empty list.
    error: worktrees.data === null ? worktrees.error : live.sessions === null ? live.error : null,
    archivedError: archivedList.error,
    refresh,
    reloadArchived,
    unarchive,
    hideArchived,
  }
}
