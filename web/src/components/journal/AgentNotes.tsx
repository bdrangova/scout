import type { JournalEntry } from '@scout/shared'
import { NotebookText } from 'lucide-react'
import { useMemo, useState } from 'react'
import { toast } from 'sonner'
import { EmptyState } from '@/components/common/EmptyState'
import { replyTargetFor } from '@/lib/journal-reply'
import { sessionNotes } from '@/lib/spec-docs'
import { useSessionContext } from '@/lib/session-context'
import { useJournalState } from '@/state/journal-context'
import { useReview } from '@/state/review-context'
import { JournalEntryCard } from './JournalEntryCard'

/**
 * The agent's notes about the session as a whole, in the order they were written: the Spec tab's "Agent notes" document. Notes tied
 * to a file are not here; they show on that file's card and under their line. A superseded note stays, struck through, with a link to its replacement; Reply adds
 * an overall comment about the note.
 */
export function AgentNotes() {
  const { sessionId } = useSessionContext()
  const { dispatch } = useReview()
  const { journal } = useJournalState()
  const [replying, setReplying] = useState<string | null>(null)
  const entries = useMemo(() => sessionNotes(journal), [journal])
  const byId = useMemo(() => new Map(entries.map((entry) => [entry.id, entry])), [entries])

  function showEntry(id: string) {
    requestAnimationFrame(() => document.getElementById(`journal-${id}`)?.scrollIntoView({ block: 'center' }))
  }

  async function submitReply(entry: JournalEntry, body: string) {
    const target = await replyTargetFor(entry, sessionId)
    dispatch({ type: 'ADD_COMMENT', target, body, about: entry.id })
    setReplying(null)
    toast.success('Reply added to the overall comments')
  }

  if (entries.length === 0) {
    return <EmptyState icon={NotebookText} title="No notes yet" description="The agent writes a note when it makes a decision worth explaining. Notes about the whole session show here." />
  }
  return (
    <section aria-label="Agent notes" className="flex flex-col gap-3">
      {entries.map((entry) => (
        <JournalEntryCard
          key={entry.id}
          entry={entry}
          fileLinked={false}
          onOpenFile={() => {}}
          replacement={entry.supersededBy ? (byId.get(entry.supersededBy) ?? null) : null}
          onShowEntry={showEntry}
          replying={replying === entry.id}
          onReply={(target) => setReplying(target.id)}
          onCancelReply={() => setReplying(null)}
          onSubmitReply={(target, body) => void submitReply(target, body)}
        />
      ))}
    </section>
  )
}
