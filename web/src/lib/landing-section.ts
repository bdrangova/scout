import { mergeComments, progress, sessionStatus, type CodeReviewDetail, type Resolutions, type Review } from '@scout/shared'

export type LandingSection = 'files' | 'submit'

/**
 * The step a session opens on (the index route `/s/:id`), for code and PR reviews alike:
 * - every file reviewed, or already sent with no open comments: `submit`, which opens the Changes tab with the Send sheet over it;
 * - anything else: `files` (the Changes tab), the first thing to review. Spec and
 *   Evidence are never a landing page; deep links still reach them.
 */
export function landingSection(detail: CodeReviewDetail, review: Review, resolutions: Resolutions | null = null): LandingSection {
  const { tree } = detail
  const open = mergeComments(review, resolutions).filter((comment) => comment.status === 'open')
  const status = sessionStatus({ review, tree, resolutions })
  const { reviewed, total } = progress(review, tree, resolutions)

  if (status === 'ready' && total > 0 && reviewed === total) return 'submit'
  if ((status === 'sent' || status === 'approved') && open.length === 0) return 'submit'
  return 'files'
}
