import { WorktreeDetailSchema, WorktreeListResponseSchema, type DisposePlan, type DisposeResult, type WorktreeDetail, type WorktreeListResponse } from '@scout/shared'
import { apiGet, apiPost } from '@/lib/api'
import { useCachedAsync } from '@/lib/hooks'
import { useStoreEvents } from '@/lib/useStoreEvents'
import { useRefetchOnFocus } from './useRefetchOnFocus'

export interface WorktreeListState {
  data: WorktreeListResponse | null
  loading: boolean
  /** A load is in flight (the first, or a refresh while older data shows). */
  busy: boolean
  error: Error | null
  reload: () => void
}

/** `GET /api/worktrees`: shown from the last answer at once, then reloaded; refetched when the window regains focus. */
export function useWorktrees(): WorktreeListState {
  const state = useCachedAsync('worktrees', () => apiGet<WorktreeListResponse>('/worktrees'), WorktreeListResponseSchema)
  useRefetchOnFocus(state.reload)
  // The server answers from its last list and recomputes behind it; it says when the new one differs.
  useStoreEvents({ 'worktrees.updated': state.reload })
  return state
}

export interface WorktreeState {
  worktree: WorktreeDetail | null
  loading: boolean
  busy: boolean
  error: Error | null
  reload: () => void
}

function worktreeApiPath(id: string): string {
  return `/worktrees/${encodeURIComponent(id)}`
}

/** `GET /api/worktrees/:id`: the summary plus the linked live sessions, shown from the last answer at once, then reloaded; refetched when the window regains focus. */
export function useWorktree(id: string | undefined): WorktreeState {
  const state = useCachedAsync(id ? `worktree:${id}` : null, () => apiGet<WorktreeDetail>(worktreeApiPath(id ?? '')), WorktreeDetailSchema)
  useRefetchOnFocus(state.reload)
  return { worktree: state.data, loading: state.loading, busy: state.busy, error: state.error, reload: state.reload }
}

/** `GET /api/worktrees/:id` once, for the linked session ids the delete flow has to archive. */
export function fetchWorktree(id: string): Promise<WorktreeDetail> {
  return apiGet<WorktreeDetail>(worktreeApiPath(id))
}


/** `GET /api/worktrees/:id/dispose`: what disposing the worktree would do, and what blocks it. */
export function fetchDisposePlan(id: string): Promise<DisposePlan> {
  return apiGet<DisposePlan>(`${worktreeApiPath(id)}/dispose`)
}

/** `POST /api/worktrees/:id/dispose`. A blocked plan is a 409 `ApiRequestError` with `reason` `blocked`. */
export function runDispose(id: string): Promise<DisposeResult> {
  return apiPost<DisposeResult>(`${worktreeApiPath(id)}/dispose`)
}
