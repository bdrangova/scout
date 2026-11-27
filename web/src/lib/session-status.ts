import type { SessionListItem, SessionStatus, SessionSummary, TestRunSummary } from '@scout/shared'
import { pluralize } from './format'
import { DECISION_LABELS } from './runs'
import { STATUS_TONE, type Tone } from './status-tone'

/** A row that loaded: a code review or a test run (not a broken manifest). */
export type LiveSummary = SessionSummary | TestRunSummary

export function isLiveSummary(item: SessionListItem): item is LiveSummary {
  return !('error' in item)
}

export function isTestRunSummary(item: SessionListItem): item is TestRunSummary {
  return isLiveSummary(item) && item.kind === 'test-run'
}

export function isSessionSummary(item: SessionListItem): item is SessionSummary {
  return isLiveSummary(item) && item.kind !== 'test-run'
}

/** The fields the status wording reads, the same for both kinds (a test run's `reviewed/total` is the progress). */
export function statusSourceOf(summary: LiveSummary): StatusSource {
  if (summary.kind !== 'test-run') return summary
  return { kind: summary.kind, status: summary.status, progress: { reviewed: summary.reviewed, total: summary.total }, openComments: summary.openComments, lastSend: summary.lastSend }
}

type StatusSource = Pick<SessionSummary, 'status' | 'progress' | 'openComments' | 'lastSend'> & {
  /** The session's kind, when known: a PR review words its ready state "Ready to copy". */
  kind?: string | undefined
}

export interface StatusPillSpec {
  /** The full wording, read by screen readers and shown as the tooltip. */
  label: string
  /** From `STATUS_TONE.session`. */
  dot: Tone
}

/** The list's status wording on top of `STATUS_TONE.session`: progress and open-comment counts fold into the label.  */
export function statusPill(summary: StatusSource): StatusPillSpec {
  const { tone: dot, label } = STATUS_TONE.session(summary.status, summary.kind)
  const base = { dot }
  if (statusWord(summary) === 'Nothing to review') return { ...base, label: 'Nothing to review' }
  switch (summary.status) {
    case 'in-progress':
      return { ...base, label: `${label} · ${summary.progress.reviewed} of ${summary.progress.total}` }
    case 'sent': {
      const decision = sentDecisionLabel(summary.lastSend)
      // Approve went out but a file is no longer approved (Approved needs all of them): say so instead of "Changes sent · Approve".
      if (summary.lastSend?.decision === 'approve') return { ...base, label: `${label} · Approve, not all files approved` }
      return { ...base, label: decision ? `${label} · ${decision}` : label }
    }
    case 'updated':
      return { ...base, label: summary.openComments > 0 ? `${label} · ${pluralize(summary.openComments, 'open comment')}` : label }
    default:
      return { ...base, label }
  }
}

function sentDecisionLabel(lastSend: SessionSummary['lastSend']): string | null {
  if (!lastSend || lastSend.decision === 'undecided') return null
  return DECISION_LABELS[lastSend.decision]
}

/** The short status word of the list row: the tone's label, or "Nothing to review" for a session without files. */
export function statusWord(summary: Pick<SessionSummary, 'progress'> & { status: SessionStatus; kind?: string | undefined }): string {
  if (summary.status === 'unreviewed' && summary.progress.total === 0) return 'Nothing to review'
  return STATUS_TONE.session(summary.status, summary.kind).label
}
