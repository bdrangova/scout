import type { DecisionChoice } from './DecisionPicker'

/** The test run's wording: Approve, Request changes (no Reject; the run is re-run, not abandoned). */
export const TEST_RUN_DECISION_CHOICES: readonly DecisionChoice[] = [
  { value: 'approve', label: 'Approve', hint: 'Run is good as is.' },
  { value: 'request-changes', label: 'Request changes', hint: 'Claude applies comments, re-runs as needed.' },
]
