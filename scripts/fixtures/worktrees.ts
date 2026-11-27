// The Worktrees page: `store/worktrees/` holds linked worktrees of `clean-app` (a git repo with a local origin) and
// `store/config.json` points Scout's worktree folders at it. Three worktrees: one clean and ahead of the base, one
// with uncommitted changes, one with a code review, a PR review and a test run linked to it (so deleting it is refused).
import { cp, mkdir, readFile } from 'node:fs/promises'
import path from 'node:path'
import { CONFIG_FILE, GithubSettingsSchema, runFolderOf, SCHEMA_VERSION, type GithubSettings, type TestRunManifest } from '@scout/shared'
import { computeWorkingTree } from '@scout/shared/git/working-tree'
import { publishReport } from '@scout/shared/pr-review/report'
import { makePrReport } from '@scout/shared/testing/pr-review'
import { writeJsonAtomic } from '../../cli/src/store.ts'
import { BASE_REF, fixturesDir, git, makeManifest, storeDir, writeFiles, writeSessionFolder } from './common.ts'
import { WORKTREE_CODE_REVIEW_SESSION_ID, WORKTREE_FIX_RUN_SESSION_ID, WORKTREE_PR_REVIEW_SESSION_ID, WORKTREE_TEST_RUN_SESSION_ID } from './ids.ts'
import type { Media } from './media.ts'

export const worktreesDir = path.join(storeDir, 'worktrees')

export interface WorktreeReport {
  path: string
  branch: string
  covers: string
}

async function addWorktree(main: string, name: string, branch: string): Promise<string> {
  const dir = path.join(worktreesDir, name)
  await git(main, ['worktree', 'add', '-q', '-b', branch, dir, BASE_REF])
  return dir
}

async function commit(dir: string, files: Record<string, string>, message: string): Promise<void> {
  await writeFiles(dir, files)
  await git(dir, ['add', '-A'])
  await git(dir, ['commit', '-q', '-m', message])
}

/**
 * The PR reviews' Assigned PRs tab follows real repos and teams through the local `gh` login. Which ones is personal, so
 * it comes from `scripts/fixtures/github.local.json` (git-ignored, a `GithubSettings` object) when present; otherwise a
 * neutral example that shows the settings but finds no PRs.
 */
const EXAMPLE_GITHUB: GithubSettings = {
  repos: ['example-org/example-app'],
  teams: [{ id: 'example-team', name: 'Example Team', githubTeams: ['example-org/example-team'], members: [] }],
}

async function fixtureGithub(): Promise<GithubSettings> {
  const file = path.join(import.meta.dirname, 'github.local.json')
  const text = await readFile(file, 'utf8').catch(() => null)
  if (text === null) return EXAMPLE_GITHUB
  const parsed = GithubSettingsSchema.safeParse(JSON.parse(text))
  if (!parsed.success) throw new Error(`${file}: not GithubSettings: ${parsed.error.message}`)
  return parsed.data
}

/** Creates the worktrees of `main` (the `clean-app` checkout), the linked sessions and `config.json`. */
export async function writeWorktrees(main: string, origin: string, media: Media): Promise<WorktreeReport[]> {
  await mkdir(worktreesDir, { recursive: true })
  // A plain folder next to the worktrees: scanning ignores it (no `.git` file).
  await mkdir(path.join(worktreesDir, 'notes'), { recursive: true })
  // The main checkout (`clean-app`) sits on its session branch, not the default one, with one uncommitted file: the pinned
  // "main checkout" row of the Work page shows both.
  await writeFiles(main, { 'scratch-notes.md': 'Try the export filters against the staging data.\n' })

  const exportFilters = await addWorktree(main, 'qi-15500-export-filters', 'qi-15500-export-filters')
  await commit(exportFilters, { 'src/export/filters.ts': 'export const filters = ["status", "owner"] as const\n' }, 'Add export filters')
  await commit(exportFilters, { 'src/export/filters.test.ts': 'import { filters } from "./filters"\nconsole.assert(filters.length === 2)\n' }, 'Test export filters')

  const bulkArchive = await addWorktree(main, 'qi-15512-bulk-archive', 'qi-15512-bulk-archive')
  await commit(bulkArchive, { 'src/archive/bulk.ts': 'export function archiveAll(ids: string[]): number {\n  return ids.length\n}\n' }, 'Add bulk archive')
  await writeFiles(bulkArchive, { 'src/archive/bulk.ts': 'export function archiveAll(ids: string[]): number {\n  return new Set(ids).size\n}\n', 'src/archive/notes.md': 'TODO: confirm dialog\n' })

  const polish = await addWorktree(main, 'qi-15531-trial-bar-polish', 'qi-15531-trial-bar-polish')
  await commit(polish, { 'src/components/TrialBar.tsx': 'export function TrialBar(): string {\n  return "Trial ends soon"\n}\n' }, 'Polish the trial bar')

  const review = makeManifest({
    id: WORKTREE_CODE_REVIEW_SESSION_ID,
    title: 'QI-15531: Trial bar polish',
    repo: polish,
    origin,
    branch: 'qi-15531-trial-bar-polish',
    createdAt: '2026-10-26T09:00:00.000Z',
    tickets: [{ key: 'QI-15531', url: null }],
  })
  // Two captures of its own, so the Evidence tab lists Captures and the linked Test runs side by side.
  await writeSessionFolder(review, {
    evidence: {
      files: [{ file: 'trial-bar.png', from: media.png }, { file: 'upgrade-flow.webm', from: media.webm }],
      index: {
        items: [
          { file: 'trial-bar.png', caption: 'Trial bar on the dashboard', description: 'Free plan with 7 days left.', order: 0 },
          { file: 'upgrade-flow.webm', caption: 'Upgrade from the bar', description: 'Click Upgrade, pick a plan, see the confirmation.', order: 1 },
        ],
      },
    },
  })

  const run: TestRunManifest = {
    schemaVersion: SCHEMA_VERSION,
    kind: 'test-run',
    id: WORKTREE_TEST_RUN_SESSION_ID,
    title: 'QI-15531: Trial bar polish, test run',
    createdAt: '2026-10-26T09:30:00.000Z',
    updatedAt: '2026-10-26T09:30:00.000Z',
    agent: { type: 'claude-code', sessionId: null, cliVersion: null, entrypoint: null },
    tickets: [{ key: 'QI-15531', url: null }],
    run: { repo: polish, feature: 'f', area: 'a' },
  }
  // The run folder lives in the session folder: the demo run with its plan and bugs copied inside.
  const runDir = await writeSessionFolder(run, {})
  await cp(path.join(fixturesDir, 'test-runs', 'demo', 'run'), runFolderOf(runDir), { recursive: true })

  // A second run on the same branch, in mode `fix`: before / after captures per step (the Evidence tab's compare views).
  const fixRun: TestRunManifest = {
    ...run,
    id: WORKTREE_FIX_RUN_SESSION_ID,
    title: 'QI-15531: Trial bar polish, fix run',
    createdAt: '2026-10-26T09:45:00.000Z',
    updatedAt: '2026-10-26T09:45:00.000Z',
  }
  const fixDir = await writeSessionFolder(fixRun, {})
  await cp(path.join(fixturesDir, 'test-runs', 'fix-run', 'run'), runFolderOf(fixDir), { recursive: true })

  const prReview = { ...makeManifest({
    id: WORKTREE_PR_REVIEW_SESSION_ID,
    title: 'QI-15531: Trial bar polish, PR review',
    repo: polish,
    origin,
    branch: 'qi-15531-trial-bar-polish',
    createdAt: '2026-10-26T10:00:00.000Z',
    tickets: [{ key: 'QI-15531', url: null }],
  }), kind: 'pr-review' as const }
  const prDir = await writeSessionFolder(prReview, {
    spec: {
      files: [{ file: 'jira-QI-15531.md', text: '# QI-15531: Trial bar polish\n\n- **Type:** Story · **Status:** In Review · **Assignee:** Mira Chen\n\nShow trial users how long they have left, and let them upgrade from the bar.\n\n## Acceptance criteria\n\n- The bar shows the date the trial ends.\n- An expired trial cannot be dismissed.\n' }],
      index: { items: [{ file: 'jira-QI-15531.md', type: 'jira', title: 'QI-15531: Trial bar polish', url: 'https://example.atlassian.net/browse/QI-15531' }] },
    },
  })
  const { tree, patches } = await computeWorkingTree({ repo: polish, baseRef: BASE_REF })
  const report = makePrReport(tree)
  report.id = 'trial-bar-polish-review'
  report.findings[0]!.path = 'src/components/TrialBar.tsx'
  report.findings[0]!.title = 'The trial bar hides its end date'
  report.findings[0]!.body = 'Show the date the trial ends next to "Trial ends soon".'
  report.overview = {
    summary: [
      'Trial users now see a bar at the top of every page saying their trial ends soon, with an Upgrade button.',
      'Once the trial has expired the bar turns red and cannot be dismissed.',
      'The upgrade request now waits for the payment to confirm before showing the plan as active.',
      'One finding: the bar never says when the trial ends, so "soon" can mean today or next month.',
    ],
    tags: ['feature', 'frontend', 'backend'],
    title: 'Trial bar polish',
    description: '## What\n\nPolishes the trial bar from QI-15531.\n\n- Adds the expired state\n- Waits for the payment before switching plans\n\n## Testing\n\nChecked by hand on a trial account.',
    author: 'mira-chen',
    headRef: 'qi-15531-trial-bar-polish',
    baseRef: 'master',
    labels: ['trial', 'ui'],
    draft: false,
    openedAt: '2026-10-25T14:20:00.000Z',
    commits: 2,
    tickets: [{ key: 'QI-15531', title: 'Trial bar polish', url: 'https://example.atlassian.net/browse/QI-15531' }],
  }
  await publishReport(prDir, report, prDir, tree, patches)

  await writeJsonAtomic(path.join(storeDir, CONFIG_FILE), { worktreeFolders: [worktreesDir], github: await fixtureGithub() })
  return [
    { path: exportFilters, branch: 'qi-15500-export-filters', covers: 'clean, 2 commits ahead' },
    { path: bulkArchive, branch: 'qi-15512-bulk-archive', covers: '1 commit ahead, a modified file and an untracked file (delete refused: dirty)' },
    { path: polish, branch: 'qi-15531-trial-bar-polish', covers: `clean, 2 commits ahead, linked to ${WORKTREE_CODE_REVIEW_SESSION_ID} (two captures), ${WORKTREE_PR_REVIEW_SESSION_ID}, ${WORKTREE_TEST_RUN_SESSION_ID} and ${WORKTREE_FIX_RUN_SESSION_ID} (before / after) (delete refused: sessions)` },
  ]
}
