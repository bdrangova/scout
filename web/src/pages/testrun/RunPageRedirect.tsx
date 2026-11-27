import { Navigate, useParams, useSearchParams } from 'react-router'
import { SEND_PARAM } from '@/components/send/send-context'
import { testRunRoute } from '@/lib/paths'
import { DETAILS_PARAM, RETIRED_PAGE_SECTION } from '@/lib/run-details'
import { searchString } from '@/lib/scope'

/**
 * A retired page of a test run (`/t/:id/overview`, `gaps`, `data-setup`, `logs`, `submit`) opens Review with what replaced it: the Run details
 * sheet on the matching section, or the Send sheet for Submit. `?item=` and `?lines=` (a bug, a log, an excerpt) and what a send left in the URL stay.
 */
export function RunPageRedirect({ page }: { page: string }) {
  const { id = '' } = useParams()
  const [searchParams] = useSearchParams()
  const next = new URLSearchParams(searchParams)
  const section = RETIRED_PAGE_SECTION[page]
  if (section !== undefined) next.set(DETAILS_PARAM, section)
  else next.set(SEND_PARAM, '1')
  return <Navigate to={{ pathname: testRunRoute(id, 'review'), search: searchString(next) }} replace />
}
