import { currentProposal } from '@scout/shared'
import { useEffect } from 'react'
import { useAgent } from '@/state/agent-context'
import { useReview } from '@/state/review-context'
import { useCurrentPrReport } from './pr-review-context'

/**
 * Puts Claude's revised suggestions in place as their answers arrive, once each, whichever finding is on screen. The wording it replaced
 * is kept for Undo, and an approval is cleared: the new comment needs a fresh look.
 */
export function FindingRevisions() {
  const agent = useAgent()
  const { report } = useCurrentPrReport()
  const { state, dispatch } = useReview()
  const answers = agent?.state?.answers
  const requests = agent ? report?.findings.flatMap((finding) => agent.threadForFinding(finding.id)) : undefined
  useEffect(() => {
    if (!report || !requests || !answers) return
    for (const { request, answer } of requests) {
      if (answer?.wording === undefined || request.finding === undefined) continue
      const finding = report.findings.find((f) => f.id === request.finding)
      if (!finding) continue
      const proposal = currentProposal(report, finding, state.review)
      const revisions = proposal.revisions ?? []
      if (revisions.some((r) => r.request === request.id)) continue
      dispatch({
        type: 'SET_PROPOSAL',
        id: finding.id,
        proposal: { ...proposal, body: answer.wording, verdict: 'none', revisions: [...revisions, { request: request.id, previous: proposal.body }], updatedAt: new Date().toISOString() },
      })
    }
  }, [report, requests, answers, state.review, dispatch])
  return null
}
