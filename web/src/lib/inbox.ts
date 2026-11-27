import type { AssignedPr, AssignedPrsResponse, LocalPrReview } from '@scout/shared'

/** Other people's PRs only count while nobody looked at them in Scout: a started review moves to Work, the rest is closed. */
const isWaiting = (row: { status: string }): boolean => row.status === 'pending'

export interface InboxView {
  assigned: readonly AssignedPr[]
  teams: readonly { id: string; name: string; prs: readonly AssignedPr[] }[]
  /** Not-started reviews that no section above covers. */
  other: readonly LocalPrReview[]
}

/** What the Inbox shows: the PRs of the Assigned and Team sections and the not-started "Other" reviews that are still waiting. Your own PRs are not here. */
export function inboxView(data: AssignedPrsResponse): InboxView {
  return {
    assigned: data.assignedToMe.filter(isWaiting),
    teams: data.teams.map((team) => ({ ...team, prs: team.prs.filter(isWaiting) })),
    other: data.other.filter(isWaiting),
  }
}

/** The Inbox badge: how many PRs are assigned to me (the list under Inbox in the sidebar); the teams' PRs and the other reviews are not counted. */
export function waitingCount(data: AssignedPrsResponse | null): number {
  if (data === null || data.problem !== null) return 0
  return inboxView(data).assigned.length
}
