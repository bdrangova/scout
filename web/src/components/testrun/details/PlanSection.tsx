import { RunMarkdownCard } from '../RunMarkdownCard'
import type { PlanFile } from './run-overview'

/** The run's plan documents, one folding card each. */
export function PlanSection({ sessionId, plans }: { sessionId: string; plans: readonly PlanFile[] }) {
  return (
    <div className="flex flex-col gap-4">
      {plans.map((plan) => (
        <RunMarkdownCard key={plan.fileRef} sessionId={sessionId} fileRef={plan.fileRef} title={plan.title} />
      ))}
    </div>
  )
}
