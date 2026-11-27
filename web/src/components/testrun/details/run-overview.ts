import type { Panel, TestRunDetail } from '@scout/shared'
import { runSummaryMarkdown } from '@/components/submit/run-summary'

/** A plan document of the run: `plan:test-plan.md`, shown as a card of the Test plan section. */
export interface PlanFile {
  fileRef: string
  title: string
}

export interface RunOverview {
  /** The key-value panel named like an environment: the Environment section holds it, once. */
  environment: readonly { key: string; value: string }[] | null
  plans: PlanFile[]
  /** Every other panel the index lists, in order (the Documents section); the summary text and the environment are not repeated here. */
  others: Panel[]
}

const isPlanMarkdown = (ref: string | undefined): ref is string => ref !== undefined && /^plan:.+\.md$/i.test(ref)

/**
 * Sorts the index's overview panels into the sheet's sections: the environment and the plan documents (the `.md` files of a links panel,
 * whose other links stay a links panel) get their own, the summary markdown is the Summary's, the rest are documents.
 */
export function splitOverview(index: TestRunDetail['index']): RunOverview {
  const summaryText = runSummaryMarkdown(index)?.markdown
  let environment: RunOverview['environment'] = null
  const plans: PlanFile[] = []
  const others: Panel[] = []
  let summarySeen = false
  for (const panel of index.overview) {
    if (panel.type === 'key-value' && environment === null && /environment/i.test(panel.title ?? '')) {
      environment = panel.items
    } else if (panel.type === 'markdown' && !summarySeen && panel.markdown === summaryText) {
      summarySeen = true
    } else if (panel.type === 'links') {
      const files = panel.items.filter((item) => item.scenario === undefined && isPlanMarkdown(item.ref))
      for (const item of files) plans.push({ fileRef: item.ref ?? '', title: item.label })
      const rest = panel.items.filter((item) => !files.includes(item))
      if (rest.length > 0) others.push({ ...panel, items: rest })
    } else {
      others.push(panel)
    }
  }
  return { environment, plans, others }
}
