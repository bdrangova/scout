import { PendingPanel } from '@/components/submit/PendingPanel'
import { DecisionPanel, OverallFeedbackPanel } from '@/components/submit/ComposeColumn'
import { OpenComments } from '@/components/submit/OpenComments'
import { PrDescriptionPanel } from '@/components/submit/PrDescriptionPanel'
import { useCodeReviewDetail } from '@/lib/detail-kind'
import { useSessionContext } from '@/lib/session-context'
import { useReview } from '@/state/review-context'
import { useCommentActions } from '@/state/useCommentActions'
import type { SendReviewState } from '@/state/useSendReview'

/**
 * What the Send sheet of a code review holds, in the order a send is decided: the pending notice (after a send), the decision, the overall
 * feedback, the open comments and, when the agent wrote one, the PR description.
 */
export function CodeReviewSendBody({ send }: { send: SendReviewState }) {
  const { sessionId } = useSessionContext()
  const detail = useCodeReviewDetail()
  const { state, comments } = useReview()
  const actions = useCommentActions()
  return (
    <>
      {send.pending && <PendingPanel sessionId={sessionId} repoPath={send.cwd} mode={send.pending.mode} copied={send.pending.copied} />}
      <DecisionPanel />
      <OverallFeedbackPanel />
      <OpenComments comments={comments} review={state.review} detail={detail} {...actions} />
      {detail.prDescription && <PrDescriptionPanel />}
    </>
  )
}
