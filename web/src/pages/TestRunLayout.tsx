import { useMemo } from 'react'
import { Navigate, useParams } from 'react-router'
import { ShellConfigProvider } from '@/components/layout/ShellConfigProvider'
import { SessionLoading } from '@/components/layout/SessionLoading'
import { SessionError } from '@/components/layout/SessionError'
import { SessionErrorBar } from '@/components/layout/SessionErrorBar'
import { SessionShell } from '@/components/layout/SessionShell'
import { isTestRunDetail } from '@/lib/detail-kind'
import { sessionTabTitle, useDocumentTitle } from '@/lib/document-title'
import { useSessionDetail } from '@/lib/hooks'
import { SessionContext, type SessionContextValue } from '@/lib/session-context'
import { AgentProvider } from '@/state/AgentProvider'
import { ReviewProvider } from '@/state/ReviewProvider'

/** `/t/:id`: the test run's frame, SessionLayout's counterpart with the test-run shell config and no PR comments. */
export function TestRunLayout() {
  const { id } = useParams()
  const { detail, error, reload } = useSessionDetail(id)
  const value = useMemo<SessionContextValue | null>(
    () => (id && detail ? { sessionId: id, detail, reload } : null),
    [id, detail, reload],
  )
  useDocumentTitle(detail ? sessionTabTitle(detail) : null)

  if (!id) return <Navigate to="/" replace />

  if (error) {
    return (
      <>
        <SessionErrorBar id={id} />
        <SessionError id={id} error={error} onRetry={reload} />
      </>
    )
  }

  if (!value) return <SessionLoading label="Loading test run…" />

  // A code review opened under /t: hand it to its own routes.
  if (!isTestRunDetail(value.detail)) return <Navigate to={`/s/${encodeURIComponent(id)}`} replace />

  return (
    <SessionContext.Provider value={value}>
      <ShellConfigProvider kind="test-run">
        <ReviewProvider>
          <AgentProvider sessionId={id}>
            <SessionShell />
          </AgentProvider>
        </ReviewProvider>
      </ShellConfigProvider>
    </SessionContext.Provider>
  )
}
