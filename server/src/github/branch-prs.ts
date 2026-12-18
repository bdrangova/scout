// The PR of each local branch, straight from GitHub: one `gh pr list` of my own PRs per repository, cached for a few minutes, so
// the Work page knows a PR was merged without anyone running `scout pr-sync`. Failures (no gh, signed out, offline) read as "unknown".
import { z } from 'zod'
import type { PrSummary } from '@scout/shared'
import { gitTry } from '@scout/shared/git/run'
import { defaultGhRunner } from './gh.ts'
import type { GhRunner } from './gh.ts'
import { repoOfRemote } from './pr-url.ts'

export const BRANCH_PRS_CACHE_MS = 3 * 60_000
/** The list never holds up the Work page for longer than this; a slower answer is used on the next load. */
const WAIT_MS = 4_000

const GhListedPrSchema = z.object({
  number: z.number().int().positive(),
  url: z.string(),
  title: z.string(),
  state: z.string(),
  isDraft: z.boolean(),
  headRefName: z.string(),
  baseRefName: z.string(),
  headRefOid: z.string().optional(),
  updatedAt: z.string(),
})

export interface BranchPr extends PrSummary {
  /** The PR's last head commit, to tell whether the local branch moved on after a merge. */
  headSha: string | null
}

function toSummary(raw: z.infer<typeof GhListedPrSchema>): BranchPr {
  const state = raw.state === 'MERGED' ? 'merged' : raw.state === 'CLOSED' ? 'closed' : raw.isDraft ? 'draft' : 'open'
  return { number: raw.number, url: raw.url, title: raw.title, state, baseRef: raw.baseRefName, headRef: raw.headRefName, updatedAt: raw.updatedAt, headSha: raw.headRefOid ?? null }
}

/** Newest PR first wins for a branch (a reopened branch name keeps its latest PR). */
export function indexByBranch(prs: readonly BranchPr[]): Map<string, BranchPr> {
  const byBranch = new Map<string, BranchPr>()
  for (const pr of [...prs].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))) if (!byBranch.has(pr.headRef)) byBranch.set(pr.headRef, pr)
  return byBranch
}

export class BranchPrs {
  private readonly cache = new Map<string, { at: number; value: Promise<Map<string, BranchPr> | null> }>()

  constructor(
    private readonly gh: GhRunner = defaultGhRunner,
    private readonly now: () => number = Date.now,
  ) {}

  /** `owner/name` of a checkout's `origin`; null when it is not on GitHub. */
  async repoOf(checkout: string): Promise<string | null> {
    const remote = await gitTry(checkout, ['remote', 'get-url', 'origin'])
    return remote === null ? null : repoOfRemote(remote.trim())
  }

  /** My PRs of `repo` by head branch; null when GitHub could not be asked. Waits at most a few seconds (then null, the answer lands in the cache). */
  async forRepo(repo: string, cwd: string): Promise<Map<string, BranchPr> | null> {
    let entry = this.cache.get(repo)
    if (entry === undefined || this.now() - entry.at > BRANCH_PRS_CACHE_MS) {
      const value = this.gh(['pr', 'list', '--repo', repo, '--author', '@me', '--state', 'all', '--limit', '200', '--json', 'number,url,title,state,isDraft,headRefName,baseRefName,headRefOid,updatedAt'], cwd)
        .then((out) => indexByBranch(z.array(GhListedPrSchema).parse(JSON.parse(out)).map(toSummary)))
        .catch(() => null)
      // Keep serving the previous answer while a new one is asked for.
      const previous = entry
      entry = { at: this.now(), value: previous ? value.then((fresh) => fresh ?? previous.value) : value }
      this.cache.set(repo, entry)
    }
    let timer: ReturnType<typeof setTimeout> | undefined
    const timeout = new Promise<null>((resolve) => {
      timer = setTimeout(() => resolve(null), WAIT_MS)
    })
    try {
      return await Promise.race([entry.value, timeout])
    } finally {
      clearTimeout(timer)
    }
  }

  /** The PR of `branch` in the repository `checkout` belongs to; null when unknown. */
  async prOf(checkout: string, branch: string | null): Promise<BranchPr | null> {
    if (branch === null) return null
    const repo = await this.repoOf(checkout)
    if (repo === null) return null
    return (await this.forRepo(repo, checkout))?.get(branch) ?? null
  }
}

export const branchPrs = new BranchPrs()
