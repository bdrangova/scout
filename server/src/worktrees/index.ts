import fs from 'node:fs/promises'
import path from 'node:path'
import { agentCwd, manifestKind } from '@scout/shared'
import type { LooseCheckout, MainCheckout, SessionListItem, SessionSummary, TestRunSummary, WorktreeDetail, WorktreeListResponse, WorktreeSummary } from '@scout/shared'
import { git, gitTry } from '@scout/shared/git/run'
import { HttpError, conflict, errorMessage, notFound } from '../errors.ts'
import { readSettings } from '../settings.ts'
import type { Store } from '../store/index.ts'
import { discoverWorktrees, worktreeId } from './discover.ts'
import type { FoundWorktree } from './discover.ts'
import { branchPrs, type BranchPr } from '../github/branch-prs.ts'
import { runningApps } from './running-apps.ts'
import { defaultBranchOf, summarizeWorktree } from './summary.ts'
import type { WorktreeBase } from './summary.ts'

/** Worktrees summarised at once; each runs several git processes. */
const CONCURRENCY = 8

async function mapLimited<T, R>(items: readonly T[], limit: number, fn: (item: T) => Promise<R>): Promise<R[]> {
  const results: R[] = new Array<R>(items.length)
  let next = 0
  const worker = async (): Promise<void> => {
    for (let i = next++; i < items.length; i = next++) results[i] = await fn(items[i] as T)
  }
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker))
  return results
}

const posix = (p: string): string => p.split(path.sep).join('/')

async function realPosix(p: string): Promise<string> {
  try {
    return posix(await fs.realpath(p))
  } catch {
    return posix(p)
  }
}

function isListed(item: SessionListItem): item is SessionSummary | TestRunSummary {
  return !('error' in item)
}

interface LinkedSession {
  id: string
  kind: ReturnType<typeof manifestKind>
  item: SessionListItem | undefined
}

/** Live sessions per (realpath'd) working directory, newest first. */
async function sessionsByCwd(store: Store): Promise<Map<string, LinkedSession[]>> {
  const [items, ids] = await Promise.all([store.listSessions(), store.sessionIds()])
  const byId = new Map(items.map((item) => [item.id, item]))
  const result = new Map<string, LinkedSession[]>()
  const entries = await Promise.all(
    ids.map(async (id) => {
      const manifest = await store.readManifest(id)
      return manifest.ok ? { cwd: await realPosix(agentCwd(manifest.manifest)), id, kind: manifestKind(manifest.manifest), item: byId.get(id) } : null
    }),
  )
  // `listSessions` is newest first; keep that order.
  const order = new Map(items.map((item, index) => [item.id, index]))
  entries
    .filter((e): e is NonNullable<typeof e> => e !== null)
    .sort((a, b) => (order.get(a.id) ?? 0) - (order.get(b.id) ?? 0))
    .forEach(({ cwd, ...linked }) => result.set(cwd, [...(result.get(cwd) ?? []), linked]))
  return result
}

/** GitHub's own PR of the branch (fresh state) without the head sha the summary does not carry. */
function summaryOf(pr: BranchPr | null): WorktreeDetail['pr'] {
  if (pr === null) return null
  const { headSha: _headSha, ...summary } = pr
  return summary
}

function withSessions(base: WorktreeBase, linked: LinkedSession[], branchPr: BranchPr | null = null): WorktreeDetail {
  const sessions = { 'code-review': 0, 'pr-review': 0, 'test-run': 0 }
  for (const { kind } of linked) sessions[kind] += 1
  const linkedSessions = linked.flatMap(({ item }) => (item && isListed(item) ? [item] : []))
  const sessionPr = linkedSessions.flatMap((item) => (item.kind === 'test-run' ? [] : item.pr ? [item.pr] : []))[0] ?? null
  return { ...base, pr: summaryOf(branchPr) ?? sessionPr, sessions, sessionIds: linked.map(({ id }) => id), linkedSessions }
}

type CheckoutFields = Omit<MainCheckout, 'defaultBranch' | 'onDefaultBranch'> & { mainRepo: string | null }

/**
 * The git facts of a checkout; a folder git cannot read (not a checkout, or gone) reads as no branch and zero counts.
 * With `light` the working tree is not diffed (the slow part): the counts come from the newest linked session that has them.
 */
async function checkoutFields(found: FoundWorktree, overlayRoot: string, linked: LinkedSession[], light = false): Promise<CheckoutFields> {
  const sessionIds = linked.map(({ id }) => id)
  try {
    // A folder inside some other repository (a test run's plain folder) is not a checkout of its own.
    const top = await gitTry(found.path, ['rev-parse', '--show-toplevel'])
    if (top === null || (await realPosix(top.trim())) !== found.path) throw new Error('not the top level of a checkout')
    const summary = await summarizeWorktree(found, overlayRoot, runningApps, { stats: !light })
    const { path: p, name, branch, ticket, baseRef, ahead, behind, uncommitted, mainRepo, appUrl } = summary
    const fromSession = light ? linked.flatMap(({ item }) => (item && isListed(item) && 'stats' in item ? [item.stats] : []))[0] : undefined
    const stats = fromSession ? { files: fromSession.files, additions: fromSession.additions, deletions: fromSession.deletions } : summary.stats
    return { path: p, name, branch, ticket, baseRef, ahead, behind, stats, uncommitted, appUrl, sessionIds, mainRepo }
  } catch {
    const name = path.posix.basename(found.path) || found.path
    return { path: found.path, name, branch: null, ticket: null, baseRef: null, ahead: null, behind: null, stats: { files: 0, additions: 0, deletions: 0 }, uncommitted: 0, appUrl: null, sessionIds, mainRepo: null }
  }
}

/** Re-discovers every worktree of the configured folders with its sessions; computed live, never stored. */
export async function loadWorktrees(home: string, store: Store): Promise<{ response: WorktreeListResponse; details: WorktreeDetail[] }> {
  const { worktreeFolders } = await readSettings(home)
  const [discovery, byCwd] = await Promise.all([discoverWorktrees(worktreeFolders), sessionsByCwd(store)])
  const overlayRoot = path.join(home, 'cache', 'objects')
  const settled = await mapLimited(discovery.found, CONCURRENCY, async (found) => {
    try {
      const base = await summarizeWorktree(found, overlayRoot)
      return { ok: true as const, base, pr: await branchPrs.prOf(base.path, base.branch) }
    } catch (err) {
      return { ok: false as const, folder: found.folder, error: `${found.path}: ${errorMessage(err)}` }
    }
  })
  const errors = [...discovery.errors]
  const details: WorktreeDetail[] = []
  for (const result of settled) {
    if (result.ok) details.push(withSessions(result.base, byCwd.get(result.base.path) ?? [], result.pr))
    else errors.push({ folder: result.folder, error: result.error })
  }
  details.sort((a, b) => a.name.localeCompare(b.name) || a.path.localeCompare(b.path))
  const items: WorktreeSummary[] = details.map(({ linkedSessions: _linked, ...summary }) => summary)

  // Main checkouts: the folders that are one, and the main repository of every listed worktree.
  const mains = new Map<string, FoundWorktree>(discovery.mainFolders.map((found) => [found.path, found]))
  for (const detail of details) {
    if (detail.mainRepo === null) continue
    const real = await realPosix(detail.mainRepo)
    if (!mains.has(real)) mains.set(real, { path: real, folder: detail.folder })
  }
  const worktreePaths = new Set(details.map((detail) => detail.path))
  const looseFound: FoundWorktree[] = [...byCwd.keys()].filter((cwd) => !worktreePaths.has(cwd) && !mains.has(cwd)).map((cwd) => ({ path: cwd, folder: '' }))
  const [mainFields, looseFields] = await Promise.all([
    mapLimited([...mains.values()], CONCURRENCY, (found) => checkoutFields(found, overlayRoot, byCwd.get(found.path) ?? [])),
    mapLimited(looseFound, CONCURRENCY, (found) => checkoutFields(found, overlayRoot, byCwd.get(found.path) ?? [], true)),
  ])
  const mainCheckouts: MainCheckout[] = mainFields
    .map(({ mainRepo: _mainRepo, ...fields }) => {
      const defaultBranch = defaultBranchOf(fields.baseRef)
      return { ...fields, defaultBranch, onDefaultBranch: defaultBranch === null || fields.branch === defaultBranch }
    })
    .sort((a, b) => a.name.localeCompare(b.name) || a.path.localeCompare(b.path))
  const looseCheckouts: LooseCheckout[] = looseFields.sort((a, b) => a.path.localeCompare(b.path))
  return { response: { folders: worktreeFolders, items, mainCheckouts, looseCheckouts, errors }, details }
}

/** One worktree with its sessions. Only that worktree is summarised (the rest are just discovered), so it stays quick with many worktrees. */
export async function worktreeDetail(home: string, store: Store, id: string): Promise<WorktreeDetail> {
  const { worktreeFolders } = await readSettings(home)
  const [discovery, byCwd] = await Promise.all([discoverWorktrees(worktreeFolders), sessionsByCwd(store)])
  const found = discovery.found.find((f) => worktreeId(f.path) === id)
  if (!found) throw notFound(`no worktree ${id}`)
  const base = await summarizeWorktree(found, path.join(home, 'cache', 'objects'))
  return withSessions(base, byCwd.get(base.path) ?? [], await branchPrs.prOf(base.path, base.branch))
}

/** `git worktree remove` (never `--force`, the branch stays), refused while changes or live sessions would be lost. */
export async function deleteWorktree(home: string, store: Store, id: string): Promise<void> {
  const wt = await worktreeDetail(home, store, id)
  if (wt.uncommitted > 0) throw conflict(`${wt.name} has ${wt.uncommitted} uncommitted change${wt.uncommitted === 1 ? '' : 's'}`, 'dirty')
  const live = wt.sessions['code-review'] + wt.sessions['pr-review'] + wt.sessions['test-run']
  if (live > 0) throw conflict(`${wt.name} has ${live} live session${live === 1 ? '' : 's'}; archive them first`, 'sessions')
  if (wt.mainRepo === null) throw new HttpError(422, `cannot find the main checkout of ${wt.name}`)
  try {
    await git(wt.mainRepo, ['worktree', 'remove', wt.path])
  } catch (err) {
    throw conflict(errorMessage(err), 'git')
  }
}
