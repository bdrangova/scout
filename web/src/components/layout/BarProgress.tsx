import { VerdictBar } from '@/components/session/VerdictBar'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { useSessionSummary } from './useSessionSummary'

/**
 * The review's progress in the bar, the same on every page: a 4px line along the bar's bottom edge, split by verdict (approved, rejected, commented; the rest stays empty), and one short
 * count at the right, `9 of 26 reviewed` (`9/26` below 1280px, hidden on a phone). The tooltip, and assistive technology, get the breakdown: `7 approved · 1 rejected · 1 commented`.
 * Needs the bar's positioning (the line is absolute) and its `TooltipProvider`.
 */
export function BarProgress() {
  const { progress, verdicts } = useSessionSummary()
  const breakdown = `${verdicts.approved} approved · ${verdicts.rejected} rejected · ${verdicts.commented} commented`
  return (
    <>
      <div aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0">
        <VerdictBar summary={verdicts} thin className="w-full" />
      </div>
      <Tooltip>
        <TooltipTrigger
          render={<section aria-label="Review progress" data-slot="bar-progress" className="shrink-0 text-[13px] font-semibold whitespace-nowrap tabular-nums max-[520px]:hidden" />}
        >
          {/* Keyed by the count, so a changed number fades in instead of switching. */}
          <span key={progress.reviewed} className="view-fade @max-[1280px]:sr-only">
            {progress.reviewed} of {progress.total} reviewed
          </span>
          <span key={`short-${progress.reviewed}`} aria-hidden className="view-fade hidden @max-[1280px]:inline">
            {progress.reviewed}/{progress.total}
          </span>
          <span className="sr-only">. {breakdown}</span>
        </TooltipTrigger>
        <TooltipContent side="bottom">{breakdown}</TooltipContent>
      </Tooltip>
    </>
  )
}
