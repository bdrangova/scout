import type { Decision } from '@scout/shared'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useSearchParams } from 'react-router'
import { suggestDecision, suggestTestRunDecision, verdictSummary } from '@/components/submit/verdict-summary'
import { pluralize } from '@/lib/format'
import type { QueuedReplyCounts } from '@/lib/pr-replies'
import {
  DECISION_LABELS,
  SEND_TARGET_LABELS,
  applyReviewCommand,
  describeApiError,
  desktopNewSessionUrl,
  sendReview,
  sessionOrigin,
  type SendTarget,
  type SessionOrigin,
} from '@/lib/runs'
import { useSessionContext } from '@/lib/session-context'
import { useAgent } from './agent-context'
import { usePrComments } from './pr-comments-context'
import { useReview } from './review-context'

const PENDING_PARAM = 'pending'
const TARGET_PARAM = 'target'

export interface PendingState {
  mode: SendTarget
  /** The command went to the clipboard with this send (not after a reload). */
  copied: boolean
}

export interface SendReviewState {
  /** The directory the agent works in (the repo, or a test run's checkout). */
  cwd: string
  origin: SessionOrigin
  /** Whether "Current session" is a possible target (a Desktop session needs a recorded id). */
  canContinue: boolean
  target: SendTarget
  setTarget: (target: SendTarget) => void
  /** The feedback was written and waits for Claude Code to pick it up (`?pending=`). */
  pending: PendingState | null
  sending: boolean
  sendError: string | null
  /** `Send 1 comment + Request changes to the current session · 11 files not reviewed`; null until a decision exists. */
  sendSummary: string | null
  /** Why the send button is off, when it is. */
  sendBlocker: string | null
  send: () => Promise<void>
}

function describeSend(input: {
  openComments: number
  queued: QueuedReplyCounts
  decision: Decision
  target: SendTarget
  notReviewed: number
  /** Test runs word the decision like a code review and count scenarios, not files. */
  testRun: boolean
}): string {
  const items: string[] = []
  if (input.openComments > 0 || (input.queued.instructions === 0 && input.queued.replies === 0)) {
    items.push(input.openComments === 0 ? 'no comments' : pluralize(input.openComments, 'comment'))
  }
  if (input.queued.instructions > 0) items.push(pluralize(input.queued.instructions, 'PR instruction'))
  if (input.queued.replies > 0) items.push(pluralize(input.queued.replies, 'PR reply', 'PR replies'))
  if (input.decision !== 'undecided') items.push(DECISION_LABELS[input.decision])
  const parts = [`Send ${items.join(' + ')} to the ${SEND_TARGET_LABELS[input.target].toLowerCase()}`]
  if (input.notReviewed > 0) parts.push(`${pluralize(input.notReviewed, input.testRun ? 'scenario' : 'file')} not reviewed`)
  return parts.join(' · ')
}

type ParamsPatch = (next: URLSearchParams) => void

/**
 * The send flow of the Submit page and of the Send sheet: the target choice, the send call and the URL state
 * (`?pending=`/`?target=` after a send) that survives a review reload. `open` is whether the screen showing it is open (always, on the Submit page):
 * the decision the verdicts point to is pre-selected, and the target chosen again, once per opening.
 */
export function useSendReview(open = true): SendReviewState {
  const { sessionId, detail, reload: reloadDetail } = useSessionContext()
  const testRun = detail.kind === 'test-run'
  // The agent works in the repo (code review) or the checkout (test run); sent feedback is applied with `/scout-apply-review`.
  const cwd = detail.kind === 'test-run' ? detail.manifest.run.repo : detail.manifest.repo.path
  const { state, items, comments, dispatch, flushSave, reload: reloadReview } = useReview()
  const { queued, flushReplies } = usePrComments()
  const agentLine = useAgent()
  const decision = state.review.overall.decision
  const [params, setParams] = useSearchParams()
  const [sending, setSending] = useState(false)
  const [sendError, setSendError] = useState<string | null>(null)

  const agent = detail.manifest.agent
  const origin = sessionOrigin(agent)
  // A Desktop session without a recorded id has nothing to pick the feedback up.
  const canContinue = origin !== 'desktop' || agent.sessionId !== null
  // Reset on every opening on purpose: the choice is per send, not a preference.
  const defaultTarget: SendTarget = canContinue ? 'current' : 'new'
  const [target, setTarget] = useState<SendTarget>(defaultTarget)
  const [wasOpen, setWasOpen] = useState(open)
  if (wasOpen !== open) {
    setWasOpen(open)
    if (!open) setTarget(defaultTarget)
  }

  const [copied, setCopied] = useState(false)
  const pending = useMemo<PendingState | null>(
    () => (params.get(PENDING_PARAM) === null ? null : { mode: params.get(TARGET_PARAM) === 'new' ? 'new' : 'current', copied }),
    [params, copied],
  )

  const openComments = comments.filter((comment) => comment.status === 'open').length
  const files = verdictSummary(state.review, { files: items })
  // PR instructions and replies can go out on their own, without a decision (the server accepts it).
  const draftsOnly = queued.instructions + queued.replies > 0
  const agentOpen = agentLine?.openCount ?? 0
  const sendBlocker =
    agentOpen > 0 ? `Waiting for the agent to answer ${agentOpen === 1 ? '1 request' : `${agentOpen} requests`}` : items.length === 0 && !draftsOnly ? (testRun ? 'No scenarios to review' : 'Nothing to review') : decision === 'undecided' && !draftsOnly ? 'Pick a decision first' : null
  const sendSummary = decision === 'undecided' && !draftsOnly ? null : describeSend({ openComments, queued, decision, target, notReviewed: files.notReviewed, testRun })

  // Pre-select the decision the verdicts point to, once per opening; the reviewer can change it.
  const preselected = useRef(false)
  useEffect(() => {
    if (!open) {
      preselected.current = false
      return
    }
    if (preselected.current) return
    preselected.current = true
    if (decision !== 'undecided' || state.review.overall.cleared) return
    const suggestion = testRun ? suggestTestRunDecision(files, openComments) : suggestDecision(files)
    if (suggestion !== 'undecided') dispatch({ type: 'SET_DECISION', decision: suggestion })
  }, [open, decision, state.review.overall.cleared, files, dispatch, testRun, openComments])

  const patchParams = useCallback(
    (patch: ParamsPatch) => {
      setParams(
        (current) => {
          const next = new URLSearchParams(current)
          patch(next)
          return next
        },
        { replace: true },
      )
    },
    [setParams],
  )

  const send = useCallback(async () => {
    setSending(true)
    setSendError(null)
    setCopied(false)
    // Copied right away, while the click still counts as a user gesture; harmless if the send then fails.
    const copying = navigator.clipboard.writeText(applyReviewCommand(sessionId)).then(
      () => true,
      () => false,
    )
    try {
      // The server snapshots the review on disk: every comment shown must be saved first.
      // A reply typed a moment ago is still in its box's debounce: save it too, or it is not in the snapshot.
      const [reviewSaved, repliesSaved] = await Promise.all([flushSave(), flushReplies()])
      if (!reviewSaved || !repliesSaved) {
        setSendError("Your latest changes couldn't be saved, so nothing was sent. Check the comments below and send again.")
        return
      }
      await sendReview(sessionId, decision)
      patchParams((next) => {
        next.set(PENDING_PARAM, '1')
        next.set(TARGET_PARAM, target)
      })
      setCopied(await copying)
      if (origin === 'desktop' && target === 'new') {
        // May be blocked after the await; the pending panel repeats the link.
        window.location.assign(desktopNewSessionUrl(cwd, sessionId))
      }
      reloadReview()
      reloadDetail()
    } catch (reason: unknown) {
      setSendError(describeApiError(reason))
    } finally {
      setSending(false)
    }
  }, [target, origin, sessionId, decision, flushSave, flushReplies, patchParams, cwd, reloadReview, reloadDetail])

  return {
    cwd,
    origin,
    canContinue,
    target,
    setTarget,
    pending,
    sending,
    sendError,
    sendSummary,
    sendBlocker,
    send,
  }
}
