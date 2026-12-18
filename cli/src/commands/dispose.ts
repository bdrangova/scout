// `scout dispose [path] [--yes]`: the dashboard's Dispose for a worktree. Archives its Scout sessions, removes the worktree folder and,
// when its PR is merged, deletes the local branch (never the GitHub one). Without --yes it prints the plan and exits 2.
// Needs the dashboard running: it owns the worktree list and the PR lookup.
import { createHash } from 'node:crypto'
import { realpath } from 'node:fs/promises'
import path from 'node:path'
import type { Command } from 'commander'
import { DisposePlanSchema, DisposeResultSchema, type DisposePlan } from '@scout/shared'
import { topLevel } from '@scout/shared/git/repo'
import { dashboardOrigin, readConfig } from '../config.ts'
import { resolveHome } from '../store.ts'

/** Same id the dashboard gives a worktree: the first 12 hex of sha256 of its real path. */
export function worktreeIdOf(realPath: string): string {
  return createHash('sha256').update(realPath.split(path.sep).join('/')).digest('hex').slice(0, 12)
}

export function describePlan(plan: DisposePlan): string {
  const lines = [`Worktree: ${plan.path}${plan.branch ? ` (branch ${plan.branch})` : ''}`]
  lines.push(plan.pr ? `PR: ${plan.pr.url} (${plan.pr.state})` : 'PR: none known')
  lines.push(`Sessions to archive${plan.merged ? ' as Done' : ''}: ${plan.sessions.length === 0 ? 'none' : plan.sessions.map((s) => s.title).join('; ')}`)
  lines.push(`Local branch: ${plan.deleteBranch ? 'deleted (PR merged)' : 'kept'}. The GitHub branch is never touched.`)
  if (plan.blockers.length > 0) lines.push('Blocked:', ...plan.blockers.map((b) => `- ${b.message}`))
  return lines.join('\n')
}

async function call(origin: string, url: string, init?: RequestInit): Promise<unknown> {
  let res: Response
  try {
    res = await fetch(`${origin}/api${url}`, init)
  } catch {
    throw new Error(`the Scout dashboard is not running at ${origin} (start it, then retry)`)
  }
  const body: unknown = await res.json().catch(() => null)
  if (!res.ok) {
    const message = (body as { error?: unknown } | null)?.error
    throw new Error(typeof message === 'string' ? message : `${init?.method ?? 'GET'} ${url} failed with ${res.status}`)
  }
  return body
}

export function registerDispose(program: Command): void {
  program
    .command('dispose')
    .argument('[path]', 'the worktree (default: the checkout of the current folder)')
    .option('--yes', 'actually dispose; without it, print the plan and exit 2')
    .description('Archive a worktree\'s sessions, remove the worktree, delete the local branch when its PR is merged')
    .action(async (target: string | undefined, options: { yes?: boolean }) => {
      const top = await realpath(await topLevel(path.resolve(target ?? process.cwd())))
      const origin = dashboardOrigin(await readConfig(resolveHome()))
      const id = worktreeIdOf(top)
      const plan = DisposePlanSchema.parse(await call(origin, `/worktrees/${id}/dispose`))
      console.log(describePlan(plan))
      if (plan.blockers.length > 0) {
        process.exitCode = 1
        return
      }
      if (options.yes !== true) {
        console.log('Re-run with --yes to dispose.')
        process.exitCode = 2
        return
      }
      const result = DisposeResultSchema.parse(await call(origin, `/worktrees/${id}/dispose`, { method: 'POST' }))
      console.log(`Disposed: ${result.archived.length} session(s) archived, worktree removed${result.branchDeleted ? ', local branch deleted' : ''}.`)
    })
}
