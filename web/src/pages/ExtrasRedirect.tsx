import { Navigate, useParams, useSearchParams } from 'react-router'
import { sessionRoute } from '@/lib/paths'
import { searchString } from '@/lib/scope'
import { JournalRedirect } from './JournalRedirect'

/**
 * The old `/s/:id/extras` route: the extras are documents of the Spec tab. The query comes along, so a deep link to an item
 * (`?doc=extra:architecture.md`) opens it and the old `?mode=` still reads (grid, else Full); the old `?tab=journal` goes to the notes.
 */
export function ExtrasRedirect() {
  const { id = '' } = useParams()
  const [searchParams] = useSearchParams()
  if (searchParams.get('tab') === 'journal') return <JournalRedirect />
  const next = new URLSearchParams(searchParams)
  next.delete('tab')
  return <Navigate to={{ pathname: sessionRoute('code-review', id, 'spec'), search: searchString(next) }} replace />
}
