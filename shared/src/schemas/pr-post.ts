import { z } from 'zod'
import { LineAnchorSchema } from './review.ts'

const isoDate = z.iso.datetime({ offset: true })

/** `review/pr-posts.json`: what Scout posted to GitHub for a PR review session (written only by the server). */
export const PR_POSTS_FILE = 'review/pr-posts.json'

export const PrReviewEventSchema = z.enum(['approve', 'comment', 'request-changes'])
export type PrReviewEvent = z.infer<typeof PrReviewEventSchema>

/**
 * Where one item lands on GitHub: `inline` on its lines in the one review, `file` as a file-level comment (its lines are outside the diff),
 * `summary` in the review's body (overall feedback), `reply` in an existing human thread on the same lines.
 */
export const PrPlacementSchema = z.enum(['inline', 'file', 'summary', 'reply'])
export type PrPlacement = z.infer<typeof PrPlacementSchema>

/** `proposal:<finding id>` or `comment:<comment id>`. */
export const PrPostKeySchema = z.string().regex(/^(proposal|comment):.+$/)

export const PrPostedSchema = z.object({
  key: PrPostKeySchema,
  /** sha-256 of the posted text: an item is never posted twice with the same text. */
  bodyHash: z.string().regex(/^[a-f0-9]{64}$/),
  placement: PrPlacementSchema,
  at: isoDate,
  url: z.string().nullable(),
  /** The GitHub review it was part of (inline and summary items). */
  reviewId: z.number().int().positive().nullable(),
})
export type PrPosted = z.infer<typeof PrPostedSchema>

export const PrPostedReviewSchema = z.object({ id: z.number().int().positive(), url: z.string().nullable(), event: PrReviewEventSchema, at: isoDate, headSha: z.string() })
export type PrPostedReview = z.infer<typeof PrPostedReviewSchema>

export const PrPostsSchema = z.object({
  sessionId: z.string().min(1),
  reviews: z.array(PrPostedReviewSchema),
  posted: z.array(PrPostedSchema),
})
export type PrPosts = z.infer<typeof PrPostsSchema>

/** An existing human thread on GitHub that raises the same point. */
export const PrMatchedThreadSchema = z.object({ commentId: z.string(), githubId: z.number().int().positive(), author: z.string(), url: z.string(), body: z.string() })
export type PrMatchedThread = z.infer<typeof PrMatchedThreadSchema>

export const PrPostPlanItemSchema = z.object({
  key: PrPostKeySchema,
  source: z.enum(['proposal', 'comment']),
  id: z.string(),
  title: z.string(),
  body: z.string(),
  path: z.string().nullable(),
  anchor: LineAnchorSchema.optional(),
  severity: z.enum(['critical', 'high', 'medium', 'low']).optional(),
  /** Where it lands when posted as new (never `reply`): `file` when its lines are outside the diff. */
  placement: z.enum(['inline', 'file', 'summary']),
  thread: PrMatchedThreadSchema.nullable(),
  /** Posted before with this same text: never posted again. */
  posted: z.object({ at: isoDate, url: z.string().nullable() }).nullable(),
  /** Posted before, but the text changed since. */
  editedSincePost: z.boolean(),
})
export type PrPostPlanItem = z.infer<typeof PrPostPlanItemSchema>

export const PrPostPlanSchema = z.object({
  pr: z.object({ repository: z.string(), number: z.number().int().positive(), url: z.string() }),
  headSha: z.string(),
  /** True when the signed-in GitHub user wrote the PR (only Comment is allowed); null when unknown. */
  ownPr: z.boolean().nullable(),
  items: z.array(PrPostPlanItemSchema),
  reviews: z.array(PrPostedReviewSchema),
})
export type PrPostPlan = z.infer<typeof PrPostPlanSchema>

export const PostPrReviewRequestSchema = z.object({
  event: PrReviewEventSchema,
  summary: z.string().max(65_000),
  /** The ticked items, by key. */
  items: z.array(PrPostKeySchema),
  /** Ticked items matched to a thread that go in that thread as a reply. */
  replyInThread: z.array(PrPostKeySchema),
  reportRevision: z.string(),
  treeFingerprint: z.string(),
  reviewUpdatedAt: z.string(),
})
export type PostPrReviewRequest = z.infer<typeof PostPrReviewRequestSchema>

export const PostPrReviewResultSchema = z.object({
  review: z.object({ id: z.number().int().positive(), url: z.string().nullable() }).nullable(),
  posted: z.array(z.object({ key: PrPostKeySchema, placement: PrPlacementSchema, url: z.string().nullable() })),
  /** Items GitHub refused on their lines, posted as file-level comments instead. */
  movedToFile: z.array(PrPostKeySchema),
  failed: z.array(z.object({ key: PrPostKeySchema, reason: z.string() })),
  /** Already posted with the same text: skipped. */
  skipped: z.array(PrPostKeySchema),
})
export type PostPrReviewResult = z.infer<typeof PostPrReviewResultSchema>
