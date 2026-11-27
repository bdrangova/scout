import { Navigate, useParams } from 'react-router'
import { sessionRoute } from '@/lib/paths'
import { documentSearch, NOTES_KEY, sessionNotes } from '@/lib/spec-docs'
import { useJournalState } from '@/state/journal-context'

/**
 * The old `/s/:id/journal` route (and the Extras page's `?tab=journal`): the agent's notes about the session are a document of the Spec tab. Opens
 * that document, or the Spec tab alone when the session has none. Waits for the journal to load before choosing.
 */
export function JournalRedirect() {
  const { id = '' } = useParams()
  const { journal, loading } = useJournalState()
  if (loading && journal === null) return null
  const search = sessionNotes(journal).length > 0 ? documentSearch(NOTES_KEY) : ''
  return <Navigate to={{ pathname: sessionRoute('code-review', id, 'spec'), search }} replace />
}
