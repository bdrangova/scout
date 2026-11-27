import type { ReactNode } from 'react'
import { Panel, PanelBody, PanelHeader, PanelTitle } from '@/components/ui/panel'
import { useSessionContext } from '@/lib/session-context'
import { useReview } from '@/state/review-context'
import { useCommentActions } from '@/state/useCommentActions'
import type { PendingState } from '@/state/useSendReview'
import { DecisionPicker, type DecisionChoice } from './DecisionPicker'
import { OverallComment } from './OverallComment'
import { PendingPanel } from './PendingPanel'

/** The overall feedback card: one text box that is the session's open overall comment. */
export function OverallFeedbackPanel() {
  const { dispatch, comments } = useReview()
  const { onEdit, onDelete } = useCommentActions()
  const overall = comments.find((comment) => comment.status === 'open' && comment.target.kind === 'overall') ?? null
  return (
    <Panel role="region" aria-label="Overall feedback">
      <PanelHeader>
        <PanelTitle>Overall feedback</PanelTitle>
      </PanelHeader>
      <PanelBody>
        <OverallComment
          comment={overall}
          onAdd={(body) => dispatch({ type: 'ADD_COMMENT', target: { kind: 'overall', ref: null }, body })}
          onEdit={onEdit}
          onDelete={onDelete}
        />
      </PanelBody>
    </Panel>
  )
}

/** The decision card: Approve / Request changes / Reject (or the run's own wording), clicking the chosen one clears it. */
export function DecisionPanel({ decisionChoices }: { decisionChoices?: readonly DecisionChoice[] }) {
  const { state, dispatch } = useReview()
  return (
    <Panel role="region" aria-label="Decision">
      <PanelHeader>
        <PanelTitle>Decision</PanelTitle>
      </PanelHeader>
      <PanelBody>
        <DecisionPicker choices={decisionChoices} value={state.review.overall.decision} onChange={(next) => dispatch({ type: 'SET_DECISION', decision: next })} />
      </PanelBody>
    </Panel>
  )
}

export interface ComposeColumnProps {
  pending: PendingState | null
  /** The agent's working directory (for the pending panel's Desktop link). */
  cwd: string
  /** The last card: the run summary of a test run. */
  descriptionPanel: ReactNode
  /** Wording of the decision cards; the standard three when absent. */
  decisionChoices?: readonly DecisionChoice[]
}

/** The compose side of a test run's Submit page: the pending notice (after a send), overall feedback, decision and the description card. */
export function ComposeColumn({ pending, cwd, descriptionPanel, decisionChoices }: ComposeColumnProps) {
  const { sessionId } = useSessionContext()
  return (
    <>
      {pending && <PendingPanel sessionId={sessionId} repoPath={cwd} mode={pending.mode} copied={pending.copied} />}
      <OverallFeedbackPanel />
      <DecisionPanel decisionChoices={decisionChoices} />
      {descriptionPanel}
    </>
  )
}
