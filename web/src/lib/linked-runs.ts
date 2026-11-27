import type { TestRunSummary } from '@scout/shared'
import { pluralize } from './format'

/** The run's result for a list, non-zero counts only: `2 pass · 1 fail · 1 gap · 1 blocked`; the scenario count when none of those is set. */
export function runCountsLine(counts: TestRunSummary['counts']): string {
  const parts = [
    counts.pass > 0 ? `${counts.pass} pass` : null,
    counts.fail > 0 ? `${counts.fail} fail` : null,
    counts.gap > 0 ? `${counts.gap} gap` : null,
    counts.blocked > 0 ? `${counts.blocked} blocked` : null,
  ].filter((part): part is string => part !== null)
  return parts.length > 0 ? parts.join(' · ') : pluralize(counts.scenarios, 'scenario')
}
