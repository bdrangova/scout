import { Navigate } from 'react-router'
import { SEND_PARAM } from '@/components/send/send-context'
import { landingSection } from '@/lib/landing-section'
import { useCodeReviewDetail } from '@/lib/detail-kind'
import { sessionFilesRoute } from '@/lib/paths'
import { useSessionContext } from '@/lib/session-context'
import { useReview } from '@/state/review-context'

/**
 * The index route of a session: replaces itself with the step the review should open on, for code and PR reviews. That is the Changes tab, with the Send
 * sheet open once everything is reviewed or sent. Rendered
 * inside `ReviewProvider`, which has already loaded the review, so there is no flash of another page.
 */
export function SessionIndexRedirect() {
  const { sessionId } = useSessionContext()
  const detail = useCodeReviewDetail()
  const { state, resolutions } = useReview()
  const step = landingSection(detail, state.review, resolutions)
  return <Navigate to={{ pathname: sessionFilesRoute(sessionId), search: step === 'submit' ? `?${SEND_PARAM}=1` : '' }} replace />
}
