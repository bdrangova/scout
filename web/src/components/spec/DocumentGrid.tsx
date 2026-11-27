import { ItemGrid, ItemTile } from '@/components/common/ItemGrid'
import { pluralize } from '@/lib/format'
import { documentKind, documentSubtitle, documentTarget, documentTitle, sessionNotes, type SpecDocument } from '@/lib/spec-docs'
import { useJournalState } from '@/state/journal-context'
import { useOpenCommentCount } from '@/lib/useOpenCommentCount'

interface DocumentTileProps {
  doc: SpecDocument
  onOpen: (key: string) => void
}

/** A document as a tile: its type, title and open comments (the notes say how many there are instead). */
function DocumentTile({ doc, onOpen }: DocumentTileProps) {
  const target = documentTarget(doc)
  const comments = useOpenCommentCount(target?.kind ?? 'spec', target?.ref ?? '\u0000none')
  const { journal } = useJournalState()
  const title = documentTitle(doc)
  const notes = doc.source === 'notes' ? sessionNotes(journal).length : 0
  return (
    <ItemTile
      path={doc.source === 'notes' ? 'agent-notes.md' : doc.item.path}
      kind={documentKind(doc)}
      title={title}
      label={title}
      subtitle={doc.source === 'notes' ? pluralize(notes, 'note') : documentSubtitle(doc)}
      mono={doc.source !== 'notes'}
      openComments={comments}
      onOpen={() => onOpen(doc.key)}
    />
  )
}

export interface DocumentGridProps {
  docs: readonly SpecDocument[]
  /** Open the document in the Full view. */
  onOpen: (key: string) => void
}

/** The Spec tab's Grid view: a tile per document, in order. */
export function DocumentGrid({ docs, onOpen }: DocumentGridProps) {
  return (
    <ItemGrid label="All documents">
      {docs.map((doc) => (
        <DocumentTile key={doc.key} doc={doc} onOpen={onOpen} />
      ))}
    </ItemGrid>
  )
}
