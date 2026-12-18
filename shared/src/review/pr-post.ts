import type { LineAnchor } from '../schemas/review.ts'
import type { PrCommentView } from '../schemas/pr-comments.ts'
import type { PrMatchedThread, PrPosts, PrReviewEvent } from '../schemas/pr-post.ts'
import { anchorInPatch, type PatchLine } from './patch-lines.ts'
import type { PrReviewCopyItem } from './pr-review.ts'
import { anchorLabel } from './line-anchor.ts'

export const prPostKey = (item: Pick<PrReviewCopyItem, 'source' | 'id'>): string => `${item.source}:${item.id}`

/** Where an item goes when posted as new: overall feedback in the body, lines in the diff inline, anything else file-level. */
export function prPlacement(item: Pick<PrReviewCopyItem, 'path' | 'anchor'>, patchLines: readonly PatchLine[] | null): 'inline' | 'file' | 'summary' {
  if (item.path === null) return 'summary'
  if (item.anchor === undefined || patchLines === null) return 'file'
  return anchorInPatch(patchLines, item.anchor) ? 'inline' : 'file'
}

const STOP = new Set(['this', 'that', 'with', 'from', 'when', 'what', 'have', 'here', 'there', 'should', 'would', 'could', 'which', 'their', 'about', 'into', 'than', 'then', 'they', 'them', 'also', 'only', 'will', 'does', 'just', 'like', 'make', 'need', 'please', 'line', 'code'])
const words = (text: string): Set<string> => new Set(text.toLowerCase().match(/[a-z][a-z0-9_]{3,}/g)?.filter((w) => !STOP.has(w)) ?? [])

/** Share of the smaller text's significant words the two texts have in common (0–1). */
export function claimOverlap(a: string, b: string): number {
  const wa = words(a)
  const wb = words(b)
  if (wa.size === 0 || wb.size === 0) return 0
  let shared = 0
  for (const w of wa) if (wb.has(w)) shared += 1
  return shared / Math.min(wa.size, wb.size)
}

/** How near (in lines) an existing thread must be, and how much of the wording it must share, to count as the same point. */
export const THREAD_MATCH_LINES = 5
export const THREAD_MATCH_OVERLAP = 0.25

/**
 * The open human thread that already raises this item's point: same file and side, within a few lines, sharing enough of its wording.
 * Bots, replies, outdated, removed and GitHub-resolved threads never match; the closest wording wins.
 */
export function matchExistingThread(item: Pick<PrReviewCopyItem, 'path' | 'anchor' | 'body' | 'title'>, comments: readonly PrCommentView[]): PrMatchedThread | null {
  if (item.path === null || item.anchor === undefined) return null
  const end = item.anchor.endLine ?? item.anchor.line
  let best: { score: number; comment: PrCommentView } | null = null
  for (const c of comments) {
    if (c.kind !== 'line' || c.isReply || c.author.kind !== 'human' || c.outdated || c.removedAt !== null || c.resolvedOnGitHub) continue
    if (c.path !== item.path || c.line === null || c.side !== item.anchor.side) continue
    if (Math.abs(c.line - end) > THREAD_MATCH_LINES) continue
    const score = claimOverlap(`${item.title} ${item.body}`, c.body)
    if (score >= THREAD_MATCH_OVERLAP && (best === null || score > best.score)) best = { score, comment: c }
  }
  return best === null ? null : { commentId: best.comment.id, githubId: best.comment.githubId, author: best.comment.author.login, url: best.comment.url, body: best.comment.body }
}

export function postedFor(posts: PrPosts | null, key: string): PrPosts['posted'][number] | null {
  return posts?.posted.findLast((p) => p.key === key) ?? null
}

export const GITHUB_EVENT: Record<PrReviewEvent, 'APPROVE' | 'COMMENT' | 'REQUEST_CHANGES'> = { approve: 'APPROVE', comment: 'COMMENT', 'request-changes': 'REQUEST_CHANGES' }

/** One inline comment of a GitHub review: `new` is RIGHT, `old` LEFT; a range starts at `line` and ends at `endLine`. */
export function inlineReviewComment(path: string, anchor: LineAnchor, body: string): Record<string, unknown> {
  const side = anchor.side === 'new' ? 'RIGHT' : 'LEFT'
  return anchor.endLine !== undefined && anchor.endLine !== anchor.line
    ? { path, body, side, line: anchor.endLine, start_line: anchor.line, start_side: side }
    : { path, body, side, line: anchor.line }
}

/** The review body: the summary, then each piece of overall feedback. */
export function reviewBody(summary: string, overall: readonly string[]): string {
  return [summary.trim(), ...overall.map((b) => b.trim())].filter((b) => b !== '').join('\n\n')
}

/** The text of a file-level comment for an item whose lines GitHub cannot place: it names the lines it is about. */
export function fileLevelBody(anchor: LineAnchor | undefined, body: string): string {
  return anchor === undefined ? body : `**${anchorLabel(anchor)}**\n\n${body}`
}
