// Disposing a piece of work in one go: archive its live sessions, remove the worktree folder, and delete the local branch when its PR
// is merged (the GitHub branch is never touched). What would be lost blocks it; the plan then carries a prompt for Claude to finish the job.
import type { DisposeBlocker, DisposePlan, DisposeResult } from '@scout/shared'
import { git, gitTry } from '@scout/shared/git/run'
import { conflict, errorMessage } from '../errors.ts'
import { branchPrs } from '../github/branch-prs.ts'
import type { BranchPrs } from '../github/branch-prs.ts'
import type { Store } from '../store/index.ts'
import { worktreeDetail } from './index.ts'

const plural = (n: number, word: string): string => `${n} ${word}${n === 1 ? '' : 's'}`

/** Commits on HEAD that no remote-tracking branch has; null when git can't tell. */
async function unpushedCount(repo: string): Promise<number | null> {
  const out = await gitTry(repo, ['rev-list', '--count', 'HEAD', '--not', '--remotes'])
  const n = out === null ? NaN : Number(out.trim())
  return Number.isInteger(n) ? n : null
}

/** The prompt "Copy instructions for Claude" puts on the clipboard: what to dispose, what is in the way, and how to finish. */
export function disposeInstructions(plan: Omit<DisposePlan, 'instructions'>): string {
  const lines = [
    `Clean up the finished work in ${plan.path}${plan.branch ? ` (branch ${plan.branch})` : ''}.`,
    plan.pr ? `Its PR is ${plan.pr.url} (${plan.pr.state}).` : 'It has no PR on GitHub that Scout knows of.',
    '',
    'Scout could not dispose it because:',
    ...plan.blockers.map((blocker) => `- ${blocker.message}`),
    '',
    'Please:',
    '1. Look at what is in the way (git status, git log --not --remotes) and tell me what it is.',
    '2. Ask me before throwing anything away. Push or commit what should be kept, discard only what I agree to drop.',
    `3. When the worktree is clean, run: scout dispose ${plan.path} --yes`,
    '   It archives the Scout sessions, removes the worktree folder' + (plan.merged ? ' and deletes the local branch (the PR is merged).' : ' and keeps the branch.'),
    'Never delete the branch on GitHub.',
  ]
  return lines.join('\n')
}

/** What disposing the worktree `id` would do, and what stops it. */
export async function disposePlan(home: string, store: Store, id: string, prs: BranchPrs = branchPrs): Promise<DisposePlan> {
  const wt = await worktreeDetail(home, store, id)
  const [branchPr, unpushed, head] = await Promise.all([prs.prOf(wt.path, wt.branch), unpushedCount(wt.path), gitTry(wt.path, ['rev-parse', 'HEAD'])])
  const merged = (branchPr ?? wt.pr)?.state === 'merged'
  // After a squash merge the branch's commits are on no remote; that is fine unless the branch moved on after the PR's last commit.
  const movedOn = merged && branchPr?.headSha != null && head !== null && head.trim() !== branchPr.headSha
  const blockers: DisposeBlocker[] = []
  if (wt.uncommitted > 0) blockers.push({ kind: 'dirty', message: `${plural(wt.uncommitted, 'uncommitted change')} in the worktree.` })
  if (unpushed !== null && unpushed > 0 && (!merged || movedOn)) {
    blockers.push({ kind: 'unpushed', message: merged ? `${plural(unpushed, 'commit')} on the branch after the PR was merged, on no remote.` : `${plural(unpushed, 'commit')} not pushed to any remote.` })
  }
  if (wt.mainRepo === null) blockers.push({ kind: 'no-main', message: `Scout cannot find the main checkout of ${wt.name}, so git cannot remove the worktree.` })
  const sessions = wt.linkedSessions.map((item) => ({ id: item.id, title: 'title' in item ? item.title : item.id }))
  const plan: Omit<DisposePlan, 'instructions'> = {
    worktreeId: wt.id,
    name: wt.name,
    path: wt.path,
    branch: wt.branch,
    pr: branchPr ? (({ headSha: _headSha, ...summary }) => summary)(branchPr) : wt.pr,
    merged,
    sessions: wt.sessionIds.map((sid) => sessions.find((s) => s.id === sid) ?? { id: sid, title: sid }),
    uncommitted: wt.uncommitted,
    unpushed,
    deleteBranch: merged && wt.branch !== null,
    blockers,
  }
  return { ...plan, instructions: blockers.length > 0 ? disposeInstructions(plan) : '' }
}

/** Runs the plan. Refused (409 `blocked`) while anything blocks it; the sessions are archived as Done when the PR is merged. */
export async function dispose(home: string, store: Store, id: string, prs: BranchPrs = branchPrs): Promise<DisposeResult> {
  const plan = await disposePlan(home, store, id, prs)
  if (plan.blockers.length > 0) throw conflict(plan.blockers.map((b) => b.message).join(' '), 'blocked')
  const wt = await worktreeDetail(home, store, id)
  const mainRepo = wt.mainRepo
  if (mainRepo === null) throw conflict(`cannot find the main checkout of ${wt.name}`, 'blocked')
  const archived: string[] = []
  for (const session of plan.sessions) {
    await store.archiveSession(session.id, new Date(), plan.merged)
    archived.push(session.id)
  }
  try {
    await git(mainRepo, ['worktree', 'remove', wt.path])
  } catch (err) {
    throw conflict(errorMessage(err), 'git')
  }
  let branchDeleted = false
  if (plan.deleteBranch && plan.branch !== null) {
    // -D: a squash-merged branch is not an ancestor of the base, but its PR is merged.
    branchDeleted = (await gitTry(mainRepo, ['branch', '-D', plan.branch])) !== null
  }
  return { archived, removed: true, branchDeleted }
}
