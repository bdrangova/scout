import { waitingCount } from '@/lib/inbox'
import { useAssignedPrs } from './useAssignedPrs'

/** How many other people's PRs wait for your review (the badge of the Inbox in the nav); 0 until GitHub has answered or when it can't. */
export function useInboxCount(): number {
  return waitingCount(useAssignedPrs().data)
}
