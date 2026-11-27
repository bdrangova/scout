import { Navigate, useParams, useSearchParams } from 'react-router'
import { SEND_PARAM } from '@/components/send/send-context'
import { sessionFilesRoute } from '@/lib/paths'
import { searchString } from '@/lib/scope'

/** The old `/s/:id/submit` route: Send is a sheet over the Changes tab, opened here (what a send left in the URL, `?pending=`, stays). */
export function SubmitRedirect() {
  const { id = '' } = useParams()
  const [searchParams] = useSearchParams()
  const next = new URLSearchParams(searchParams)
  next.set(SEND_PARAM, '1')
  return <Navigate to={{ pathname: sessionFilesRoute(id), search: searchString(next) }} replace />
}
