import { Router } from 'express'
import type { WorktreeListResponse } from '@scout/shared'
import type { StoreEventBus } from '../events.ts'
import type { Store } from '../store/index.ts'
import { dispose, disposePlan } from '../worktrees/dispose.ts'
import { deleteWorktree, loadWorktrees, worktreeDetail } from '../worktrees/index.ts'

export function worktreesRouter(home: string, store: Store, bus?: StoreEventBus): Router {
  const router = Router()
  // The list runs git in every checkout (seconds with many of them). The last answer is served at once; when it is older than a moment
  // it is recomputed in the background, and `worktrees.updated` tells the pages when the new answer differs. Loads are shared.
  const FRESH_MS = 1_500
  let last: { at: number; response: WorktreeListResponse; json: string } | null = null
  let inFlight: Promise<WorktreeListResponse> | null = null
  const refresh = (): Promise<WorktreeListResponse> => {
    inFlight ??= loadWorktrees(home, store)
      .then(({ response }) => {
        const json = JSON.stringify(response)
        const changed = last !== null && last.json !== json
        last = { at: Date.now(), response, json }
        if (changed) bus?.emit({ type: 'worktrees.updated' })
        return response
      })
      .finally(() => {
        inFlight = null
      })
    return inFlight
  }
  const load = (fresh: boolean): Promise<WorktreeListResponse> => {
    if (last === null || fresh) return refresh()
    if (Date.now() - last.at >= FRESH_MS) void refresh().catch(() => undefined)
    return Promise.resolve(last.response)
  }
  router.get('/worktrees', async (req, res) => {
    // `?fresh=1` waits for a new list instead of the last answer.
    res.json(await load(req.query['fresh'] === '1'))
  })
  router.get('/worktrees/:id', async (req, res) => {
    res.json(await worktreeDetail(home, store, req.params.id))
  })
  router.delete('/worktrees/:id', async (req, res) => {
    await deleteWorktree(home, store, req.params.id)
    last = null
    res.status(204).end()
  })
  router.get('/worktrees/:id/dispose', async (req, res) => {
    res.json(await disposePlan(home, store, req.params.id))
  })
  router.post('/worktrees/:id/dispose', async (req, res) => {
    const result = await dispose(home, store, req.params.id)
    last = null
    res.json(result)
  })
  return router
}
