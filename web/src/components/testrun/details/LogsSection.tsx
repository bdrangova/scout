import type { RunLog } from '@scout/shared'
import { useMemo } from 'react'
import { splitLog } from '../log-lines'
import { LogList } from '../LogList'
import { LogSearchPicker } from '../LogSearchPicker'
import { LogViewer } from '../LogViewer'
import { useLogSearch } from '../useLogSearch'
import { useRunText } from '../useRunResource'
import { useTestRunDetail } from '@/lib/detail-kind'
import { useSessionContext } from '@/lib/session-context'
import { useRunDetails } from './run-details-context'

/**
 * The run's logs: Find and Failures, the list, and the selected log in the viewer with the lines scenarios link to marked. The selected log
 * is the URL's `item` (the first by default); `lines` lands the viewer on an excerpt.
 */
export function LogsSection({ logs }: { logs: readonly RunLog[] }) {
  const { sessionId } = useSessionContext()
  const detail = useTestRunDetail()
  const details = useRunDetails()
  const selected = logs.find((log) => log.path === details?.item) ?? logs[0]
  const path = selected?.path ?? ''
  // Find and the viewer share one fetch of the lines.
  const text = useRunText(sessionId, path)
  const lines = useMemo(() => splitLog(text.data ?? ''), [text.data])
  const search = useLogSearch(path, lines)
  if (selected === undefined) return null
  const target = details?.item === path ? (details.lines?.from ?? null) : null
  return (
    <div className="flex flex-col gap-4">
      <LogSearchPicker search={search} disabled={false} />
      <LogList logs={logs} scenarios={detail.scenarios} selected={path} onSelect={(next) => details?.open('logs', next)} />
      <LogViewer key={path} sessionId={sessionId} path={path} label={selected.label} scenarios={detail.scenarios} text={text} current={search.current ?? target} />
    </div>
  )
}
