// Posting a PR review session to GitHub: one review with the inline comments and the verdict, file-level comments for lines
// outside the diff, replies in matching human threads. Every post is recorded in review/pr-posts.json right away, so a
// second click (or a retry after a crash) never posts the same text twice.
import path from 'node:path'
import {
  GITHUB_EVENT, PR_POSTS_FILE, approvedProposals, PrPostsSchema, derivePrComments, emptyReview, fileLevelBody, hashPrBody, inlineReviewComment, matchExistingThread,
  parsePatchLines, postedFor, prPlacement, prPostKey, prReviewCopyItems, reviewBody,
} from '@scout/shared'
import type { PostPrReviewRequest, PostPrReviewResult, PrPlacement, PrPostPlan, PrPostPlanItem, PrPosts } from '@scout/shared'
import { readReport, reportRevision, verifiedMedia } from '@scout/shared/pr-review/report'
import { badRequest, conflict, HttpError } from '../errors.ts'
import { readTextIfExists, writeFileAtomic } from '../store/fs.ts'
import type { LoadedSession, Store } from '../store/index.ts'
import { KeyedLock } from '../store/lock.ts'
import { readPrComments, readPrReplies, readPrResolutions, readResolutions, readReview } from '../store/review.ts'
import { classifyGhFailure, GhCommandError, type GhRunner } from './gh.ts'

const lock = new KeyedLock()
let viewer: Promise<string | null> | null = null

/** The signed-in GitHub login, asked once per server; null when gh cannot tell. */
function viewerLogin(gh: GhRunner, cwd: string): Promise<string | null> {
  viewer ??= gh(['api', 'user', '--jq', '.login'], cwd).then((out) => out.trim() || null, () => { viewer = null; return null })
  return viewer
}
/** Tests only. */
export function resetViewerLogin(): void { viewer = null }

export async function readPrPosts(dir: string, sessionId: string): Promise<PrPosts> {
  const text = await readTextIfExists(path.join(dir, PR_POSTS_FILE))
  return text === null ? { sessionId, reviews: [], posted: [] } : PrPostsSchema.parse(JSON.parse(text))
}

async function loadPlanInputs(store: Store, session: LoadedSession) {
  if (session.manifest.kind !== 'pr-review') throw badRequest('not a PR review')
  const report = await readReport(session.dir)
  if (!report) throw badRequest('import a PR review report first')
  const [review, resolutions, { tree, patches }, posts, prComments, prResolutions, replies] = await Promise.all([
    readReview(session.dir, session.id).then((r) => r ?? emptyReview(session.id)),
    readResolutions(session.dir, session.id),
    store.tree(session),
    readPrPosts(session.dir, session.id),
    readPrComments(session.dir, session.id),
    readPrResolutions(session.dir, session.id),
    readPrReplies(session.dir, session.id),
  ])
  const threads = derivePrComments(prComments, prResolutions, review.sent?.at ?? null, replies)
  return { report, review, resolutions, tree, patches, posts, threads }
}

function planItems(inputs: Awaited<ReturnType<typeof loadPlanInputs>>): PrPostPlanItem[] {
  const { report, review, resolutions, tree, patches, posts, threads } = inputs
  return prReviewCopyItems(report, tree, review, resolutions).map((item) => {
    const key = prPostKey(item)
    const patch = item.path === null ? undefined : patches.get(item.path)
    const posted = postedFor(posts, key)
    const same = posted !== null && posted.bodyHash === hashPrBody(item.body)
    return {
      key, source: item.source, id: item.id, title: item.title, body: item.body, path: item.path,
      ...(item.anchor ? { anchor: item.anchor } : {}), ...(item.severity ? { severity: item.severity } : {}),
      placement: prPlacement(item, patch === undefined ? null : parsePatchLines(patch)),
      thread: matchExistingThread(item, threads),
      posted: same ? { at: posted.at, url: posted.url } : null,
      editedSincePost: posted !== null && !same,
    }
  })
}

export async function prPostPlan(store: Store, gh: GhRunner, session: LoadedSession): Promise<PrPostPlan> {
  const inputs = await loadPlanInputs(store, session)
  const login = await viewerLogin(gh, session.dir)
  const author = inputs.report.overview?.author ?? null
  return {
    pr: { repository: inputs.report.pr.repository, number: inputs.report.pr.number, url: inputs.report.pr.url },
    headSha: inputs.report.headSha,
    ownPr: login === null || author === null ? null : login.toLowerCase() === author.toLowerCase(),
    items: planItems(inputs),
    reviews: inputs.posts.reviews,
  }
}

const REPO_RE = /^[A-Za-z0-9-]+\/[A-Za-z0-9._-]+$/

/**
 * The PR to post to, checked before it goes into a `gh api` path: the report is written by an agent, so its repository must be a
 * plain owner/name and agree with its own PR link (github.com/<owner>/<name>/pull/<number>).
 */
export function prTarget(pr: { repository: string; number: number; url: string }): { repo: string; prNumber: number } {
  const link = /^https:\/\/github\.com\/([^/]+\/[^/]+)\/pull\/(\d+)(?:[/?#]|$)/.exec(pr.url)
  if (!REPO_RE.test(pr.repository) || pr.repository.split('/').includes('..') || !link || link[1]!.toLowerCase() !== pr.repository.toLowerCase() || Number(link[2]) !== pr.number) {
    throw badRequest(`the report's PR (${pr.repository} #${pr.number}, ${pr.url}) is not a GitHub PR link that matches: refresh the report`)
  }
  return { repo: pr.repository, prNumber: pr.number }
}

function json(stdout: string): Record<string, unknown> {
  try {
    const v: unknown = JSON.parse(stdout)
    return typeof v === 'object' && v !== null ? (v as Record<string, unknown>) : {}
  } catch { return {} }
}
const urlOf = (o: Record<string, unknown>): string | null => (typeof o['html_url'] === 'string' ? o['html_url'] : null)

function ghError(error: unknown): HttpError {
  const failure = classifyGhFailure(error)
  const detail = error instanceof GhCommandError ? error.stderr.trim() || error.message : error instanceof Error ? error.message : String(error)
  if (failure === 'gh-missing') return new HttpError(502, 'GitHub CLI (gh) is not installed', failure)
  if (failure === 'not-authenticated') return new HttpError(502, 'gh is not signed in: run gh auth login', failure)
  return new HttpError(502, `GitHub refused the review: ${detail}`, failure)
}

/** GitHub could not place a comment on its lines (422 about lines/diff/position): worth one retry with those comments file-level. */
const isLineRejection = (error: unknown): boolean => error instanceof GhCommandError && /422|unprocessable/i.test(error.stderr + error.message) && /line|diff|position|path/i.test(error.stderr)

export async function postPrReview(store: Store, gh: GhRunner, session: LoadedSession, request: PostPrReviewRequest, now: () => Date = () => new Date()): Promise<PostPrReviewResult> {
  return lock.run(session.id, async () => {
    const inputs = await loadPlanInputs(store, session)
    const { report, review, tree } = inputs
    if (request.reportRevision !== reportRevision(report)) throw conflict('report changed; reload before posting', 'report-changed')
    if (request.reviewUpdatedAt !== review.updatedAt) throw conflict('review changed; reload before posting', 'review-changed')
    if (request.treeFingerprint !== tree.fingerprint) throw conflict('diff changed; reload before posting', 'tree-changed')
    for (const f of approvedProposals(report, tree, review)) for (const e of f.reproduction.evidence) {
      try { await verifiedMedia(session.dir, report, e.path) } catch { throw conflict('approved evidence is missing or changed; import and review again', 'evidence-changed') }
    }
    const plan = planItems(inputs)
    const byKey = new Map(plan.map((i) => [i.key, i]))
    const unknown = request.items.filter((k) => !byKey.has(k))
    if (unknown.length > 0) throw conflict(`no longer ready to post: ${unknown.join(', ')}; reload`, 'items-changed')
    const login = await viewerLogin(gh, session.dir)
    const ownPr = login !== null && report.overview?.author !== undefined && login.toLowerCase() === report.overview.author.toLowerCase()
    // GitHub refuses approving or requesting changes on your own PR.
    const event = ownPr ? 'comment' : request.event

    const result: PostPrReviewResult = { review: null, posted: [], movedToFile: [], failed: [], skipped: [] }
    const chosen: { item: PrPostPlanItem; placement: PrPlacement }[] = []
    for (const key of request.items) {
      const item = byKey.get(key)!
      if (item.posted !== null) { result.skipped.push(key); continue }
      const reply = item.thread !== null && request.replyInThread.includes(key)
      chosen.push({ item, placement: reply ? 'reply' : item.placement })
    }
    const inline = chosen.filter((c) => c.placement === 'inline')
    const overall = chosen.filter((c) => c.placement === 'summary')
    const body = reviewBody(request.summary, overall.map((c) => c.item.body))
    if (event === 'request-changes' && body === '') throw badRequest('write a summary to request changes')
    const nothingElse = chosen.every((c) => c.placement === 'summary')
    if (event === 'comment' && body === '' && inline.length === 0 && nothingElse) throw badRequest('nothing to post: tick a comment or write a summary')

    const { repo, prNumber } = prTarget(report.pr)
    const at = () => now().toISOString()
    const posts = inputs.posts
    const record = async (entries: PrPosts['posted'], reviewEntry?: PrPosts['reviews'][number]) => {
      posts.posted.push(...entries)
      if (reviewEntry) posts.reviews.push(reviewEntry)
      await writeFileAtomic(path.join(session.dir, PR_POSTS_FILE), JSON.stringify(posts, null, 2) + '\n')
    }
    const send = (endpoint: string, payload: unknown) => gh(['api', '--method', 'POST', endpoint, '--input', '-'], session.dir, { input: JSON.stringify(payload) })

    // 1. The one review: verdict, body, inline comments. A line GitHub cannot place sends every inline comment file-level instead (one retry).
    let fileLevel = chosen.filter((c) => c.placement === 'file')
    const reviewPayload = (comments: typeof inline) => ({ commit_id: report.headSha, event: GITHUB_EVENT[event], ...(body === '' ? {} : { body }), comments: comments.map((c) => inlineReviewComment(c.item.path!, c.item.anchor!, c.item.body)) })
    let out: string
    try {
      out = await send(`repos/${repo}/pulls/${prNumber}/reviews`, reviewPayload(inline))
    } catch (error) {
      if (inline.length === 0 || !isLineRejection(error)) throw ghError(error)
      result.movedToFile.push(...inline.map((c) => c.item.key))
      fileLevel = [...inline.map((c) => ({ ...c, placement: 'file' as const })), ...fileLevel]
      try { out = await send(`repos/${repo}/pulls/${prNumber}/reviews`, reviewPayload([])) } catch (retry) { throw ghError(retry) }
      inline.length = 0
    }
    const posted = json(out)
    const reviewId = typeof posted['id'] === 'number' ? posted['id'] : null
    const reviewUrl = urlOf(posted)
    result.review = reviewId === null ? null : { id: reviewId, url: reviewUrl }
    const stamp = at()
    const inReview = [...inline, ...overall]
    await record(
      inReview.map((c) => ({ key: c.item.key, bodyHash: hashPrBody(c.item.body), placement: c.placement, at: stamp, url: reviewUrl, reviewId })),
      reviewId === null ? undefined : { id: reviewId, url: reviewUrl, event, at: stamp, headSha: report.headSha },
    )
    result.posted.push(...inReview.map((c) => ({ key: c.item.key, placement: c.placement, url: reviewUrl })))

    // 2. File-level comments and thread replies, one call each, each recorded as soon as it lands.
    for (const c of [...fileLevel, ...chosen.filter((x) => x.placement === 'reply')]) {
      try {
        const done = c.placement === 'reply'
          ? json(await send(`repos/${repo}/pulls/${prNumber}/comments/${c.item.thread!.githubId}/replies`, { body: c.item.body }))
          : json(await send(`repos/${repo}/pulls/${prNumber}/comments`, { commit_id: report.headSha, path: c.item.path, subject_type: 'file', body: fileLevelBody(c.item.anchor, c.item.body) }))
        await record([{ key: c.item.key, bodyHash: hashPrBody(c.item.body), placement: c.placement, at: at(), url: urlOf(done), reviewId: null }])
        result.posted.push({ key: c.item.key, placement: c.placement, url: urlOf(done) })
      } catch (error) {
        result.failed.push({ key: c.item.key, reason: ghError(error).message })
      }
    }
    return result
  })
}

