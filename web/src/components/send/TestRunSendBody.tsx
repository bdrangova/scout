import { PendingPanel } from '@/components/submit/PendingPanel'
import { DecisionPanel, OverallFeedbackPanel } from '@/components/submit/ComposeColumn'
import { TEST_RUN_DECISION_CHOICES } from '@/components/submit/decision-choices'
import { OpenComments } from '@/components/submit/OpenComments'
import { useTestRunDetail } from '@/lib/detail-kind'
import { useSessionContext } from '@/lib/session-context'
import { useReview } from '@/state/review-context'
import { useCommentActions } from '@/state/useCommentActions'
import type { SendReviewState } from '@/state/useSendReview'

/** What the Send sheet of a test run holds: the pending notice (after a send), the decision (Approve / Request changes), the overall feedback and the open comments. The run's summary is in Run details. */
export function TestRunSendBody({ send }: { send: SendReviewState }) {
  const { sessionId } = useSessionContext()
  const detail = useTestRunDetail()
  const { state, comments } = useReview()
  const actions = useCommentActions()
  return (
    <>
      {send.pending && <PendingPanel sessionId={sessionId} repoPath={send.cwd} mode={send.pending.mode} copied={send.pending.copied} />}
      <DecisionPanel decisionChoices={TEST_RUN_DECISION_CHOICES} />
      <OverallFeedbackPanel />
      <OpenComments comments={comments} review={state.review} detail={detail} {...actions} />
    </>
  )
}
