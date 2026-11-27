import { useState } from 'react'
import { Link, useLocation } from 'react-router'
import { StatusDot } from '@/components/ui/status-dot'
import { useWork } from '@/hooks/useWork'
import { latestSessions } from '@/lib/latest'
import { cn } from '@/lib/utils'
import { CURRENT_ROW, NOTE, PAGE, ROW_CLASS, RowBody, ViewMore } from './NavRows'
import { useRefreshOnSettingsSaved } from './useRefreshOnSettingsSaved'

/**
 * Under Work: the five most recently updated development sessions and test runs (PR reviews are under Inbox), newest first, and "View more" for
 * five more. The open session's row is marked (a test run shown inside a session's Evidence tab before the session itself).
 * `onNavigate` runs when a row is followed (the Scout menu closes); View more never calls it.
 */
export function WorkSessionsList({ onNavigate }: { onNavigate?: () => void }) {
  const work = useWork()
  const { pathname, search } = useLocation()
  const [shown, setShown] = useState(PAGE)
  useRefreshOnSettingsSaved(work.refresh)

  const { items, total } = latestSessions(work.rows, work.sessions, shown)
  const full = `${pathname}${search}`
  const currentId = (items.find((item) => item.to.includes('?') && full.startsWith(item.to)) ?? items.find((item) => !item.to.includes('?') && (pathname === item.to || pathname.startsWith(`${item.to}/`))))?.id

  return (
    <div className="flex flex-col gap-px">
      {work.error ? (
        <p className={NOTE}>Couldn't load sessions.</p>
      ) : work.loading ? (
        <p className={NOTE} aria-busy="true">Loading…</p>
      ) : items.length === 0 ? (
        <p className={NOTE}>No sessions yet.</p>
      ) : (
        <ul aria-label="Latest work" className="m-0 flex list-none flex-col gap-px p-0">
          {items.map((item) => (
            <li key={item.id} className="view-fade">
              <Link to={item.to} aria-current={item.id === currentId ? 'page' : undefined} onClick={onNavigate} className={cn(ROW_CLASS, item.id === currentId && CURRENT_ROW)}>
                <RowBody lead={<StatusDot tone={item.tone} size="sm" label={item.status} />} title={item.title} subtitle={`${item.kindLabel}${item.ticket ? ` · ${item.ticket}` : ''}`} />
              </Link>
            </li>
          ))}
        </ul>
      )}
      {total > items.length && <ViewMore onClick={() => setShown((count) => count + PAGE)} />}
    </div>
  )
}
