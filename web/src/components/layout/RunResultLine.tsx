import { MODE_LABEL } from '@/components/testrun/compare/compare-labels'
import { Tag } from '@/components/ui/tag'
import { isTestRunDetail } from '@/lib/detail-kind'
import { runResultLine } from '@/lib/run-details'
import { useSessionContext } from '@/lib/session-context'

/** A test run's mode chip (Fix, Change, ...) and its result in plain words, in the bar where the tabs are on other sessions: `2 pass · 2 fail · 1 gap · 1 blocked`. Hidden below 1280px (Run details has the numbers). */
export function RunResultLine() {
  const { detail } = useSessionContext()
  if (!isTestRunDetail(detail)) return null
  const line = runResultLine(detail.scenarios)
  const { mode } = detail.index
  if (line === '' && mode === undefined) return null
  return (
    <>
      {mode !== undefined && (
        <Tag size="sm" data-slot="run-mode" title={`Test mode: ${MODE_LABEL[mode]}`} className="shrink-0">
          <span className="sr-only">Mode: </span>
          {MODE_LABEL[mode]}
        </Tag>
      )}
      {line !== '' && (
        <p data-slot="run-result" title={`Run result: ${line}`} className="m-0 min-w-0 truncate text-[12.5px] font-bold whitespace-nowrap @max-[1280px]:hidden">
          <span className="sr-only">Run result: </span>
          {line}
        </p>
      )}
    </>
  )
}
