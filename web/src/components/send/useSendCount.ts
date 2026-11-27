import { prReviewCopyItems } from '@scout/shared'
import { usePrReview } from '@/components/prreview/pr-review-context'
import { useSessionSummary } from '@/components/layout/useSessionSummary'
import { usePrComments } from '@/state/pr-comments-context'
import { useReview } from '@/state/review-context'

/**
 * What a send would carry, the number on the Send button: the open comments plus the PR instructions and replies waiting to go out; for a
 * PR review, the comments it would offer to copy (approved suggestions and added comments).
 */
export function useSendCount(): number {
  const { openComments } = useSessionSummary()
  const { queued } = usePrComments()
  const { state, resolutions } = useReview()
  const prReview = usePrReview()
  if (prReview) return prReview.prReview ? prReviewCopyItems(prReview.prReview, prReview.tree, state.review, resolutions).length : 0
  return openComments + queued.instructions + queued.replies
}
