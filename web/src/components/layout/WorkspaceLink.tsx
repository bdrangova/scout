import type { SessionSummary } from '@scout/shared'
import { Link } from 'react-router'
import { apiGet } from '@/lib/api'
import { useAsync } from '@/lib/hooks'
import { evidenceRunRoute } from '@/lib/paths'
import { useSessionContext } from '@/lib/session-context'
import { titleWithoutTicket } from '@/lib/work'

/**
 * A test run's way into the development session of the same work: "In workspace: <title>", leading to that session's Evidence tab on this run.
 * Nothing shows while the lookup runs, when the run has no such session, or when the lookup fails.
 */
export function WorkspaceLink() {
  const { sessionId } = useSessionContext()
  const { data } = useAsync(`workspace:${sessionId}`, () => apiGet<SessionSummary | null>(`/sessions/${encodeURIComponent(sessionId)}/workspace`))
  if (!data) return null
  return (
    <Link
      to={evidenceRunRoute(data.id, sessionId)}
      title={`Open this run inside ${data.title}`}
      data-slot="workspace-link"
      className="max-w-[17rem] min-w-0 shrink truncate text-[12.5px] font-bold underline-offset-2 hover:underline max-[1360px]:hidden"
    >
      In workspace: {titleWithoutTicket(data.title, data.tickets)}
    </Link>
  )
}
