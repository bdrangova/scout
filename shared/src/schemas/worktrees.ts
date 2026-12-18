import { z } from 'zod'
import { SessionListItemSchema } from './api.ts'
import { GithubSettingsSchema } from './github.ts'
import { PrSummarySchema } from './pr-comments.ts'

const nonNegativeInt = z.number().int().nonnegative()

/** Scout's own settings, `<home>/config.json` (`CONFIG_FILE`). A missing file reads as the defaults. */
export const SettingsSchema = z.object({
  /** Absolute folders scanned for git worktrees (`~` is expanded by the server on save). */
  worktreeFolders: z.array(z.string().min(1)).default([]),
  /** Followed repos and reviewing teams for the PR reviews' Assigned PRs tab. */
  github: GithubSettingsSchema.default({ repos: [], teams: [] }),
})
export type Settings = z.infer<typeof SettingsSchema>

/** `PUT /settings` body: the whole settings object. */
export const PutSettingsRequestSchema = SettingsSchema
export type PutSettingsRequest = z.infer<typeof PutSettingsRequestSchema>

/** `POST /settings/pick-folder`: opens the native folder chooser on the machine running Scout (macOS only, 501 elsewhere); `path` is null when cancelled. */
export const PickFolderResponseSchema = z.object({ path: z.string().min(1).nullable() })
export type PickFolderResponse = z.infer<typeof PickFolderResponseSchema>

/** Live, non-archived Scout sessions whose working directory is the worktree, counted per kind. */
export const WorktreeSessionCountsSchema = z.object({
  'code-review': nonNegativeInt,
  'pr-review': nonNegativeInt,
  'test-run': nonNegativeInt,
})
export type WorktreeSessionCounts = z.infer<typeof WorktreeSessionCountsSchema>

/**
 * One linked git worktree found directly inside a configured folder (a child directory whose `.git` is a
 * file), or listed by `git worktree list` of a configured folder that is itself a main checkout.
 * Main checkouts are never listed. Computed live, never stored.
 */
export const WorktreeSummarySchema = z.object({
  /** First 12 hex chars of sha256(path); stable while the path is. */
  id: z.string().regex(/^[0-9a-f]{12}$/),
  /** Absolute path of the worktree (posix separators). */
  path: z.string().min(1),
  /** Last segment of `path`. */
  name: z.string().min(1),
  /** The configured folder it was found through. */
  folder: z.string().min(1),
  /** Absolute path of the main checkout (from the shared git dir); null when it can't be resolved. */
  mainRepo: z.string().nullable(),
  /** Checked-out branch; null on a detached HEAD. */
  branch: z.string().nullable(),
  /** First Jira-style key in the branch name (`qi-15472-foo` → `QI-15472`), upper-cased; null when none. */
  ticket: z.string().nullable(),
  /** Resolved base ref (same order as sessions: origin/master → master → origin/main → main → origin/HEAD); null when none resolves. */
  baseRef: z.string().nullable(),
  /** Commits on HEAD not on the base, and on the base not on HEAD; null without a base. */
  ahead: nonNegativeInt.nullable(),
  behind: nonNegativeInt.nullable(),
  /** Working tree vs the merge base (committed + uncommitted, untracked files counted as added); zeros without a base. */
  stats: z.object({ files: nonNegativeInt, additions: nonNegativeInt, deletions: nonNegativeInt }),
  /** Uncommitted entries of `git status --porcelain` (staged, unstaged and untracked). Delete is refused while > 0. */
  uncommitted: nonNegativeInt,
  /** `http://localhost:<port>` of a web app served by a process running inside the worktree (lowest such port); null when none is. */
  appUrl: z.string().nullable(),
  /** The branch's PR: GitHub's answer when `gh` knows one (fresh state, e.g. merged), else the newest linked session's; null when neither does. */
  pr: PrSummarySchema.nullable(),
  sessions: WorktreeSessionCountsSchema,
  /** Ids of those live sessions (newest first), to match them with `GET /sessions`. */
  sessionIds: z.array(z.string()),
})
export type WorktreeSummary = z.infer<typeof WorktreeSummarySchema>

/** What git says about a checkout: shared by the main checkouts and the other checkouts live sessions work in. */
const CheckoutGitFields = {
  /** Absolute path (posix separators). */
  path: z.string().min(1),
  /** Last segment of `path`. */
  name: z.string().min(1),
  /** Checked-out branch right now; null on a detached HEAD or when the folder is not a git checkout. */
  branch: z.string().nullable(),
  /** First Jira-style key in the branch name, upper-cased; null when none. */
  ticket: z.string().nullable(),
  baseRef: z.string().nullable(),
  ahead: nonNegativeInt.nullable(),
  behind: nonNegativeInt.nullable(),
  stats: z.object({ files: nonNegativeInt, additions: nonNegativeInt, deletions: nonNegativeInt }),
  uncommitted: nonNegativeInt,
  /** `http://localhost:<port>` of a web app served from inside the checkout; null or absent when none is. */
  appUrl: z.string().nullable().optional(),
  /** Live, non-archived sessions whose working directory is this checkout (newest first). */
  sessionIds: z.array(z.string()),
}

/**
 * The main checkout of a repository the worktree folders belong to (the folder holding `.git`). Read with read-only git;
 * `defaultBranch` is the base ref without its remote (`origin/master` becomes `master`; null without a base) and
 * `onDefaultBranch` is false when something else is checked out there right now.
 */
export const MainCheckoutSchema = z.object({
  ...CheckoutGitFields,
  defaultBranch: z.string().nullable(),
  onDefaultBranch: z.boolean(),
})
export type MainCheckout = z.infer<typeof MainCheckoutSchema>

/** A checkout some live session works in that is neither a listed worktree nor a main checkout (no branch and zero counts when it is not a git checkout). */
export const LooseCheckoutSchema = z.object({
  ...CheckoutGitFields,
  /** Absolute path of its main checkout; null when it has none. */
  mainRepo: z.string().nullable(),
})
export type LooseCheckout = z.infer<typeof LooseCheckoutSchema>

/** `GET /worktrees`. Items sorted by name. A folder that is missing or unreadable is reported, not fatal. */
export const WorktreeListResponseSchema = z.object({
  folders: z.array(z.string()),
  items: z.array(WorktreeSummarySchema),
  /** The main checkout of every repository the folders hold worktrees of (or that a folder is), sorted by name. */
  mainCheckouts: z.array(MainCheckoutSchema),
  /** Other checkouts of live sessions, sorted by path. */
  looseCheckouts: z.array(LooseCheckoutSchema),
  errors: z.array(z.object({ folder: z.string(), error: z.string() })),
})
export type WorktreeListResponse = z.infer<typeof WorktreeListResponseSchema>

/** `GET /worktrees/:id`: the summary plus its live linked sessions (same items as `GET /sessions`, newest first). */
export const WorktreeDetailSchema = WorktreeSummarySchema.extend({
  linkedSessions: z.array(SessionListItemSchema),
})
export type WorktreeDetail = z.infer<typeof WorktreeDetailSchema>

/**
 * `DELETE /worktrees/:id` refusals (409, `ApiError.reason`): `dirty` while `uncommitted > 0`, `sessions` while
 * live linked sessions exist (archive them first). Success is 204; the branch is kept (plain `git worktree remove`, never `--force`).
 */
export const WORKTREE_DELETE_REFUSALS = ['dirty', 'sessions'] as const
export type WorktreeDeleteRefusal = (typeof WORKTREE_DELETE_REFUSALS)[number]

/** Something that stops a dispose: changes that would be lost, or no way to remove the folder. */
export const DisposeBlockerSchema = z.object({
  kind: z.enum(['dirty', 'unpushed', 'no-main']),
  message: z.string(),
})
export type DisposeBlocker = z.infer<typeof DisposeBlockerSchema>

/**
 * `GET /worktrees/:id/dispose`: what disposing the worktree would do. Archive its live sessions (as Done when the PR is merged),
 * remove the folder (`git worktree remove`, never forced), and delete the local branch only when its PR is merged (never the
 * GitHub branch). `blockers` empty means it can run; otherwise `instructions` is a ready prompt for Claude to finish the job.
 */
export const DisposePlanSchema = z.object({
  worktreeId: z.string(),
  name: z.string(),
  path: z.string(),
  branch: z.string().nullable(),
  pr: PrSummarySchema.nullable(),
  merged: z.boolean(),
  sessions: z.array(z.object({ id: z.string(), title: z.string() })),
  uncommitted: nonNegativeInt,
  /** Commits on HEAD that no remote branch has; null when git can't tell. */
  unpushed: nonNegativeInt.nullable(),
  deleteBranch: z.boolean(),
  blockers: z.array(DisposeBlockerSchema),
  instructions: z.string(),
})
export type DisposePlan = z.infer<typeof DisposePlanSchema>

/** `POST /worktrees/:id/dispose` success; a blocked plan answers 409 with `reason: 'blocked'` (fetch the plan again for the details). */
export const DisposeResultSchema = z.object({
  archived: z.array(z.string()),
  removed: z.boolean(),
  branchDeleted: z.boolean(),
})
export type DisposeResult = z.infer<typeof DisposeResultSchema>
