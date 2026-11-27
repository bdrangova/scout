import { useCallback, useMemo, type ReactNode } from 'react'
import { useSearchParams } from 'react-router'
import { RUN_SEND_PARAM, SEND_PARAM } from '@/components/send/send-context'
import { detailsParams, detailsSectionOf, parseLines, ITEM_PARAM, LINES_PARAM } from '@/lib/run-details'
import { RunDetailsContext, type RunDetailsState } from './run-details-context'

/** Owns the Run details sheet's open section, item and lines in the URL (`?details=logs&item=…&lines=5-9`). Opening it closes the Send sheet. */
export function RunDetailsProvider({ children }: { children: ReactNode }) {
  const [params, setParams] = useSearchParams()
  const section = detailsSectionOf(params)
  const item = params.get(ITEM_PARAM)
  const rawLines = params.get(LINES_PARAM)

  const open = useCallback<RunDetailsState['open']>(
    (next, target, lines) => {
      setParams(
        (current) => {
          const out = detailsParams(current, next, target, lines ? `${lines.from}-${lines.to}` : undefined)
          out.delete(SEND_PARAM)
          out.delete(RUN_SEND_PARAM)
          return out
        },
        { replace: true },
      )
    },
    [setParams],
  )
  const close = useCallback(() => setParams((current) => detailsParams(current, null), { replace: true }), [setParams])
  const value = useMemo<RunDetailsState>(() => ({ section, item, lines: parseLines(rawLines), open, close }), [section, item, rawLines, open, close])
  return <RunDetailsContext.Provider value={value}>{children}</RunDetailsContext.Provider>
}
