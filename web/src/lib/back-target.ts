/**
 * Where a session's back arrow goes: the last list page the user was on before opening it (Work, a work item, the Inbox),
 * so opening a session from a work item and pressing back returns to that work item. Without one (opened from a link), the fallback.
 */
import { INBOX_ROUTE, WORK_ROUTE } from './paths'

export interface BackTarget {
  to: string
  label: string
}

let last: BackTarget | null = null

/** A page that is not inside a session or test run (or a not-started PR review) and so can be gone back to. */
export function backTargetFor(pathname: string, search = ''): BackTarget | null {
  if (/^\/(s|t)\/[^/]+/.test(pathname) || pathname.startsWith('/pr/p/') || pathname.startsWith('/__kit')) return null
  const to = pathname + search
  if (pathname.startsWith('/w/')) return { to, label: 'Back to work item' }
  if (pathname === INBOX_ROUTE) return { to, label: 'Back to Inbox' }
  if (pathname === WORK_ROUTE) return { to, label: 'Back to Work' }
  return null
}

/** Remember the page; called on every navigation by the app shell. */
export function rememberBackTarget(pathname: string, search = ''): void {
  const target = backTargetFor(pathname, search)
  if (target) last = target
}

/** The page to go back to, or the fallback for the session's kind: Inbox for a PR review, Work otherwise. */
export function currentBackTarget(prReview: boolean): BackTarget {
  return last ?? (prReview ? { to: INBOX_ROUTE, label: 'Back to Inbox' } : { to: WORK_ROUTE, label: 'Back to Work' })
}

/** Tests only. */
export function resetBackTarget(): void {
  last = null
}
