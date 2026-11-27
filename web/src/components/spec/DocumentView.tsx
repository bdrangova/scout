import { ExtraCard } from '@/components/extras/ExtraCard'
import { AgentNotes } from '@/components/journal/AgentNotes'
import type { SpecDocument } from '@/lib/spec-docs'
import { ArtifactCard } from './ArtifactCard'
import { JiraCard } from './JiraCard'
import { MarkdownSpecCard } from './MarkdownSpecCard'

export interface DocumentViewProps {
  doc: SpecDocument
  sessionId: string
  /** The page's Comment button and `C` key bump this to open the document's comment box. */
  commentFocusToken: number
}

/** One document of the Spec tab in full: the ticket, spec or extra card with its comments below, or the agent's notes. */
export function DocumentView({ doc, sessionId, commentFocusToken }: DocumentViewProps) {
  if (doc.source === 'notes') return <AgentNotes />
  if (doc.source === 'extra') return <ExtraCard item={doc.item} sessionId={sessionId} commentFocusToken={commentFocusToken} />
  const { item } = doc
  if (item.type === 'jira') return <JiraCard item={item} sessionId={sessionId} commentFocusToken={commentFocusToken} />
  if (item.type === 'artifact') return <ArtifactCard item={item} sessionId={sessionId} commentFocusToken={commentFocusToken} />
  return <MarkdownSpecCard item={item} sessionId={sessionId} commentFocusToken={commentFocusToken} />
}
