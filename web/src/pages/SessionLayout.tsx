import { useMemo } from 'react'
import { Navigate, useParams } from 'react-router'
import { SessionLoading } from '@/components/layout/SessionLoading'
import { SessionError } from '@/components/layout/SessionError'
import { SessionErrorBar } from '@/components/layout/SessionErrorBar'
import { ShellConfigProvider } from '@/components/layout/ShellConfigProvider'
import { SessionShell } from '@/components/layout/SessionShell'
import { isTestRunDetail } from '@/lib/detail-kind'
import { sessionTabTitle, useDocumentTitle } from '@/lib/document-title'
import { useSessionDetail } from '@/lib/hooks'
import { SessionContext, type SessionContextValue } from '@/lib/session-context'
import { PrReviewProvider } from '@/components/prreview/PrReviewProvider'
import { JournalProvider } from '@/state/JournalProvider'
import { PrCommentsProvider } from '@/state/PrCommentsProvider'
import { LinkedRunsProvider } from '@/state/LinkedRunsProvider'
import { AgentProvider } from '@/state/AgentProvider'
import { ReviewProvider } from '@/state/ReviewProvider'

export function SessionLayout() {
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

  if (!value) return <SessionLoading label="Loading session…" />

  // A test run opened under /s: hand it to its own routes.
  if (isTestRunDetail(value.detail)) return <Navigate to={`/t/${encodeURIComponent(id)}`} replace />

  const shell = (
    <PrReviewProvider detail={value.detail}>
      <SessionShell />
    </PrReviewProvider>
  )
  return (
    <SessionContext.Provider value={value}>
      <ShellConfigProvider kind={value.detail.manifest.kind === 'pr-review' ? 'pr-review' : 'code-review'}>
        <ReviewProvider>
          {/* A PR review's agent listens for my replies on its findings (no "Ask agent" on comments there). */}
          {value.detail.manifest.kind === 'pr-review' ? (
            <AgentProvider sessionId={id} kind="pr-review">
              <PrCommentsProvider sessionId={id}>
                <JournalProvider sessionId={id}>{shell}</JournalProvider>
              </PrCommentsProvider>
            </AgentProvider>
          ) : (
            <AgentProvider sessionId={id}>
              <PrCommentsProvider sessionId={id}>
                <JournalProvider sessionId={id}>
                  {/* A development session shows the test runs of its work in Evidence; a PR review has none. */}
                  <LinkedRunsProvider sessionId={id}>{shell}</LinkedRunsProvider>
                </JournalProvider>
              </PrCommentsProvider>
            </AgentProvider>
          )}
        </ReviewProvider>
      </ShellConfigProvider>
    </SessionContext.Provider>
  )
}
