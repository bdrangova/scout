import type { AssignedPr, AssignedPrsResponse, SessionListItem } from '@scout/shared'
import { inboxView } from './inbox'
import { prSessionRoute } from './github'
import { sessionRoute, type SessionKind } from './paths'
import { isLiveSummary } from './session-status'
import type { Tone } from './status-tone'
import { titleWithoutTicket, type WorkRow } from './work'

/** One line under Work: a development session or a test run. */
export interface LatestItem {
  id: string
  title: string
  /** `Development`, `Test run` or `PR review`. */
  kindLabel: string
  /** The first ticket's key, if the session has one. */
  ticket: string | null
  /** Where the line goes: the session, or for a test run of a development session that session's Evidence tab (as the Work chips do). */
  to: string
  tone: Tone
  /** The status in words (read by screen readers). */
  status: string
}

export interface Latest<T> {
  /** The first `limit` items. */
  items: readonly T[]
  /** How many there are in all. */
  total: number
}

const KIND_LABEL: Record<SessionKind, string> = { 'code-review': 'Development', 'test-run': 'Test run', 'pr-review': 'PR review' }

export function kindLabel(kind: SessionKind): string {
  return KIND_LABEL[kind]
}

/**
 * The `limit` most recently updated live (not archived) development sessions and test runs (PR reviews are listed under Inbox), newest first. The route, the tone and the status wording come from
 * the Work rows' chips, so a line reads and links like the chip of the same session; a session no row placed gets its own route and a neutral dot.
 */
export function latestSessions(rows: readonly WorkRow[], sessions: readonly SessionListItem[], limit: number): Latest<LatestItem> {
  const chips = new Map(rows.flatMap((row) => row.chips.map((chip) => [chip.key, chip] as const)))
  const live = sessions.filter(isLiveSummary).filter((session) => session.kind !== 'pr-review').sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt))
  const items = live.slice(0, Math.max(0, limit)).map((session): LatestItem => {
    const kind: SessionKind = session.kind ?? 'code-review'
    const chip = chips.get(session.id)
    return {
      id: session.id,
      title: titleWithoutTicket(session.title, session.tickets),
      kindLabel: kindLabel(kind),
      ticket: session.tickets[0]?.key ?? null,
      to: chip?.to ?? sessionRoute(kind, session.id),
      tone: chip?.tone ?? 'neutral',
      status: chip?.text ?? kindLabel(kind),
    }
  })
  return { items, total: live.length }
}

/** One line under Inbox: a PR waiting for you (or a review you set up), as the Inbox page lists it. */
export interface InboxItem {
  key: string
  title: string
  /** `#12 · owner/repo · author` (a local review without a PR: `Local`). */
  subtitle: string
  /** Its Scout session when it has one (live, or a not-started placeholder); null for a PR nobody started. */
  session: { id: string; state: 'live' | 'pending' | 'archived' } | null
  /** Where it goes when it has a session; a PR without one is started from the line (it creates the placeholder first). */
  to: string | null
  prUrl: string | null
}

function assignedItem(pr: AssignedPr): InboxItem {
  const { session } = pr
  // The number leads the title; underneath, only who wrote it.
  return { key: pr.url, title: `#${pr.number} - ${pr.title}`, subtitle: pr.author, session, to: session ? prSessionRoute(session) : null, prUrl: pr.url }
}

/** The first `limit` of the PRs assigned to me (the Inbox page's first group); the teams' PRs and the other not-started reviews are on the Inbox page only. */
export function inboxPrs(data: AssignedPrsResponse | null, limit: number): Latest<InboxItem> {
  if (data === null || data.problem !== null) return { items: [], total: 0 }
  const all = inboxView(data).assigned.map(assignedItem)
  return { items: all.slice(0, Math.max(0, limit)), total: all.length }
}
