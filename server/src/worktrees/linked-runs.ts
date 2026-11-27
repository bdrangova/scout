import fs from 'node:fs/promises'
import path from 'node:path'
import { agentCwd, isTestRun } from '@scout/shared'
import type { SessionSummary, TestRunSummary } from '@scout/shared'
import { currentBranch } from '@scout/shared/git/repo'
import { notFound } from '../errors.ts'
import type { Store } from '../store/index.ts'
import { mainRepoOf } from './discover.ts'

const posix = (p: string): string => p.split(path.sep).join('/')

async function realPosix(p: string): Promise<string> {
  try {
    return posix(await fs.realpath(p))
  } catch {
    return posix(p)
  }
}

/** Where a piece of work is: the (realpath'd) folder, and, when git can tell, the main repository and the branch checked out there. */
interface Checkout {
  cwd: string
  mainRepo: string | null
  branch: string | null
}

async function checkoutOf(folder: string, storedBranch: string | null): Promise<Checkout> {
  const cwd = await realPosix(folder)
  const [branch, mainRepo] = await Promise.all([currentBranch(cwd), mainRepoOf(cwd)])
  return { cwd, mainRepo: mainRepo === null ? null : await realPosix(mainRepo), branch: branch ?? storedBranch }
}

/** Two checkouts are the same work: the same folder, or the same repository on the same branch (a worktree and the main checkout, say). */
export function sameWork(a: Checkout, b: Checkout): boolean {
  if (a.cwd === b.cwd) return true
  return a.mainRepo !== null && a.mainRepo === b.mainRepo && a.branch !== null && a.branch === b.branch
}

/**
 * The live test runs that belong to the work of a development or PR-review session, newest first: runs in the same folder, or in another
 * checkout of the same repository on the same branch. A test run itself has none. 404 for an unknown session.
 */
export async function linkedTestRuns(store: Store, id: string): Promise<TestRunSummary[]> {
  const result = await store.readManifest(id)
  if (!result.ok) throw notFound(`no session ${id}`)
  const { manifest } = result
  if (isTestRun(manifest)) return []
  const target = await checkoutOf(agentCwd(manifest), manifest.repo.branch)
  const runs = (await store.listSessions('test-run')).filter((item): item is TestRunSummary => 'kind' in item && item.kind === 'test-run')
  const cache = new Map<string, Promise<Checkout>>()
  const of = (repo: string): Promise<Checkout> => {
    const known = cache.get(repo)
    if (known) return known
    const made = checkoutOf(repo, null)
    cache.set(repo, made)
    return made
  }
  const matches = await Promise.all(runs.map(async (run) => sameWork(target, await of(run.run.repo))))
  return runs.filter((_, index) => matches[index])
}

/** The development session a test run belongs to (the newest one of the same work), or null when there is none. 404 for an unknown session; null for anything but a test run. */
export async function linkedWorkspace(store: Store, id: string): Promise<SessionSummary | null> {
  const result = await store.readManifest(id)
  if (!result.ok) throw notFound(`no session ${id}`)
  const { manifest } = result
  if (!isTestRun(manifest)) return null
  const run = await checkoutOf(agentCwd(manifest), null)
  const sessions = (await store.listSessions('code-review')).filter((item): item is SessionSummary => !('error' in item) && item.kind !== 'test-run')
  for (const session of sessions) {
    if (sameWork(run, await checkoutOf(session.repo.path, session.repo.sessionBranch))) return session
  }
  return null
}
