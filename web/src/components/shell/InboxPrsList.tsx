import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router'
import { toast } from 'sonner'
import { useAssignedPrs } from '@/hooks/useAssignedPrs'
import { createPendingPr, prSessionRoute } from '@/lib/github'
import { inboxPrs, type InboxItem } from '@/lib/latest'
import { describeApiError } from '@/lib/runs'
import { cn } from '@/lib/utils'
import { CURRENT_ROW, NOTE, PAGE, ROW_CLASS, RowBody, ViewMore } from './NavRows'

/** A PR nobody started: following it creates the not-started review (as the Inbox row's Start review does) and opens it. */
function StartRow({ item, onNavigate }: { item: InboxItem; onNavigate?: () => void }) {
  const navigate = useNavigate()
  const [busy, setBusy] = useState(false)
  async function start() {
    if (item.prUrl === null) return
    setBusy(true)
    try {
      const session = await createPendingPr(item.prUrl)
      onNavigate?.()
      await navigate(prSessionRoute(session))
    } catch (err) {
      toast.error("Couldn't start the review", { description: describeApiError(err) })
    } finally {
      setBusy(false)
    }
  }
  return (
    <button type="button" disabled={busy} onClick={() => void start()} className={ROW_CLASS}>
      <RowBody title={item.title} subtitle={item.subtitle} />
    </button>
  )
}

/**
 * Under Inbox: the PRs assigned to me (the teams' PRs are on the Inbox page), the first five and
 * "View more" for five more. A PR with a Scout session links to it, one without starts it. The open session's row is marked.
 */
export function InboxPrsList({ onNavigate }: { onNavigate?: () => void }) {
  const { data, error } = useAssignedPrs()
  const { pathname } = useLocation()
  const [shown, setShown] = useState(PAGE)
  const { items, total } = inboxPrs(data, shown)

  return (
    <div className="flex flex-col gap-px">
      {data === null ? (
        <p className={NOTE} aria-busy={error === null}>{error ? "Couldn't load the PRs." : 'Loading…'}</p>
      ) : items.length === 0 ? (
        <p className={NOTE}>Nothing assigned to you.</p>
      ) : (
        <ul aria-label="Latest PRs" className="m-0 flex list-none flex-col gap-px p-0">
          {items.map((item) => {
            const current = item.to !== null && (pathname === item.to || pathname.startsWith(`${item.to}/`))
            return (
              <li key={item.key} className="view-fade">
                {item.to !== null ? (
                  <Link to={item.to} aria-current={current ? 'page' : undefined} onClick={onNavigate} className={cn(ROW_CLASS, current && CURRENT_ROW)}>
                    <RowBody title={item.title} subtitle={item.subtitle} />
                  </Link>
                ) : (
                  <StartRow item={item} onNavigate={onNavigate} />
                )}
              </li>
            )
          })}
        </ul>
      )}
      {total > items.length && <ViewMore onClick={() => setShown((count) => count + PAGE)} />}
    </div>
  )
}
