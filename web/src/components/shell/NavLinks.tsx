import { BriefcaseBusiness, ChevronRight, Inbox, type LucideIcon } from 'lucide-react'
import { useState, type ComponentProps, type ReactNode } from 'react'
import { Link, useLocation } from 'react-router'
import { Badge } from '@/components/ui/badge'
import { useInboxCount } from '@/hooks/useInboxCount'
import { INBOX_ROUTE, WORK_ROUTE } from '@/lib/paths'
import { cn } from '@/lib/utils'
import { Hint } from '@/components/ui/hint'
import { InboxPrsList } from './InboxPrsList'
import { readStored, writeStored } from './stored'
import { WorkSessionsList } from './WorkSessionsList'

function NavItem({ to, label, icon: Icon, active, current, count, compact }: { to: string; label: string; icon: LucideIcon; active: boolean; current: boolean; count?: number; compact: boolean }) {
  const waiting = count !== undefined && count > 0
  const link = (
    <Link
      to={to}
      aria-current={current ? 'page' : undefined}
      aria-label={waiting ? `${label}, ${count} waiting` : compact ? label : undefined}
      className={cn(
        'relative flex items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-[13px] font-bold text-ink no-underline outline-none hover:bg-hover focus-visible:outline-2 focus-visible:outline-focus focus-visible:-outline-offset-2',
        active && 'bg-selected text-on-selected hover:bg-selected',
        compact && 'size-9 justify-center p-0',
      )}
    >
      <Icon aria-hidden className="size-4 shrink-0" />
      {!compact && label}
      {waiting && !compact && <Badge variant="coral" className="ml-auto h-4 min-w-4 px-1 text-[10.5px]">{count}</Badge>}
      {waiting && compact && <span aria-hidden className="absolute top-1 right-1 size-2 rounded-full border-fine border-paper-2 bg-coral" />}
    </Link>
  )
  return compact ? <Hint label={label} side="right">{link}</Hint> : link
}

/** Open unless the reader folded it; remembered in this browser. */
function useFold(key: string): [boolean, () => void] {
  const storageKey = `scout:nav-fold:${key}`
  const [open, setOpen] = useState(() => readStored(storageKey) !== 'closed')
  const toggle = () => {
    writeStored(storageKey, open ? 'closed' : 'open')
    setOpen(!open)
  }
  return [open, toggle]
}

/** A nav item with its own list under it: the chevron folds the list, the label still goes to the page. */
function NavGroup({ id, label, children, ...item }: { id: string; label: string; children: ReactNode } & Omit<ComponentProps<typeof NavItem>, 'label' | 'compact'>) {
  const [open, toggle] = useFold(id)
  const listId = `nav-group-${id}`
  return (
    <div className="flex flex-col gap-px">
      <div className="flex items-center gap-0.5">
        <div className="min-w-0 flex-1">
          <NavItem {...item} label={label} compact={false} />
        </div>
        <Hint label={`${open ? 'Fold' : 'Unfold'} ${label} list`} side="right">
          <button
            type="button"
            aria-expanded={open}
            aria-controls={listId}
            aria-label={`${open ? 'Fold' : 'Unfold'} ${label} list`}
            onClick={toggle}
            className="grid size-6 shrink-0 cursor-pointer place-items-center rounded-md border-0 bg-transparent text-ink-muted outline-none hover:bg-hover hover:text-ink focus-visible:outline-2 focus-visible:outline-focus"
          >
            <ChevronRight aria-hidden className={cn('size-3.5 transition-transform motion-reduce:transition-none', open && 'rotate-90')} />
          </button>
        </Hint>
      </div>
      {open && (
        <div id={listId} className="ml-5 border-l-fine border-line pl-1">
          {children}
        </div>
      )}
    </div>
  )
}

/**
 * Work and Inbox: the app sidebar's nav and the Scout menu's first block. Under Work its five latest sessions, under Inbox its first five PRs
 * (each list folds); `compact` is the 48px strip: the two icons only. `onNavigate` runs when a row of a list is followed.
 */
export function NavLinks({ compact = false, onNavigate }: { compact?: boolean; onNavigate?: () => void }) {
  const { pathname } = useLocation()
  const waiting = useInboxCount()
  const onWork = pathname === WORK_ROUTE
  const inbox = pathname === INBOX_ROUTE || pathname.startsWith(`${INBOX_ROUTE}/`)
  const inSession = /^\/(s|t)\/[^/]+/.test(pathname)
  const work = { to: WORK_ROUTE, icon: BriefcaseBusiness, active: !inbox && !inSession, current: onWork }
  const inboxItem = { to: INBOX_ROUTE, icon: Inbox, active: inbox, current: pathname === INBOX_ROUTE, count: waiting }
  if (compact) {
    return (
      <>
        <NavItem {...work} label="Work" compact />
        <NavItem {...inboxItem} label="Inbox" compact />
      </>
    )
  }
  return (
    <>
      <NavGroup {...work} id="work" label="Work">
        <WorkSessionsList onNavigate={onNavigate} />
      </NavGroup>
      <NavGroup {...inboxItem} id="inbox" label="Inbox">
        <InboxPrsList onNavigate={onNavigate} />
      </NavGroup>
    </>
  )
}
