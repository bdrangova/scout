import { Navigate, useParams, useSearchParams } from 'react-router'
import { BLUEPRINT_FILE_PARAM, BLUEPRINT_SELECTION_PARAM } from '@/lib/blueprint'
import { MODE_PARAM } from '@/lib/mode'
import { fileRoute, sessionFilesRoute } from '@/lib/paths'
import { searchString } from '@/lib/scope'

/**
 * The old `/s/:id/blueprint` route: the Blueprint is the Changes page's Diagram view. Its `?view=` and `?at=` keep their meaning; an old
 * `?file=` (a card opened over the diagram) opens that file in the File view, and `?file=` with `?sel=` (the picked files' cards) stays on the diagram.
 */
export function BlueprintRedirect() {
  const { id = '' } = useParams()
  const [searchParams] = useSearchParams()
  const next = new URLSearchParams(searchParams)
  const file = searchParams.get(BLUEPRINT_FILE_PARAM)
  if (file !== null && !searchParams.has(BLUEPRINT_SELECTION_PARAM)) {
    next.delete(BLUEPRINT_FILE_PARAM)
    next.set(MODE_PARAM, 'swipe')
    return <Navigate to={{ pathname: fileRoute(id, file), search: searchString(next) }} replace />
  }
  next.set(MODE_PARAM, 'diagram')
  return <Navigate to={{ pathname: sessionFilesRoute(id), search: searchString(next) }} replace />
}
