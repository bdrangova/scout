import { anchorLabel, type JournalEntry, type JournalKind } from '@scout/shared'
import type { TagProps } from '@/components/ui/tag'

/** A note a comment replies to: the id the comment's `about` carries and the title the chip quotes. */
export interface JournalReply {
  id: string
  title: string
}

export const KIND_LABEL: Record<JournalKind, string> = {
  summary: 'Summary',
  decision: 'Decision',
  implementation: 'Implementation',
  tradeoff: 'Trade-off',
  caveat: 'Caveat',
}

export const KIND_TONE: Record<JournalKind, NonNullable<TagProps['tone']>> = {
  summary: 'sunken',
  decision: 'blue',
  implementation: 'mint',
  tradeoff: 'yellow',
  caveat: 'coral',
}

export function replyOf(entry: JournalEntry): JournalReply {
  return { id: entry.id, title: entry.title }
}

/** `line 12`, `lines 12–18` (`old line 12` on the old side), or null for a note with no anchor. */
export function entryAnchorLabel(entry: JournalEntry): string | null {
  return entry.anchor ? anchorLabel(entry.anchor) : null
}
