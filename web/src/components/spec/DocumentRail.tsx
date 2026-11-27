import { useCommentedOnlyFilter, useOpenCommentRefs } from '@/components/layout/commented-only'
import { CommentedOnlyToggle } from '@/components/layout/CommentedOnlyToggle'
import { RailSection } from '@/components/layout/RailSlot'
import { documentKind, documentSubtitle, documentTarget, documentTitle, type SpecDocument } from '@/lib/spec-docs'
import { RailBlock, RailItem } from './RailItem'

export interface DocumentRailProps {
  docs: readonly SpecDocument[]
  /** The document in view (Full view); none in the grid. */
  currentKey: string | null
  onSelect: (key: string) => void
}

/** The Spec tab's block in the session rail: the one list of documents, a click opens that document in the Full view. */
export function DocumentRail({ docs, currentKey, onSelect }: DocumentRailProps) {
  const spec = useOpenCommentRefs('spec')
  const extra = useOpenCommentRefs('extra')
  const countOf = (doc: SpecDocument): number => {
    const target = documentTarget(doc)
    if (target === null || target.ref === null) return 0
    return (target.kind === 'spec' ? spec : extra).get(target.ref) ?? 0
  }
  const commented = useCommentedOnlyFilter(docs, (doc) => countOf(doc) > 0)
  return (
    <RailSection>
      <RailBlock
        title="Documents"
        count={docs.length}
        shown={commented.active ? commented.items.length : undefined}
        action={<CommentedOnlyToggle size="sm" count={commented.count} active={commented.active} onToggle={commented.toggle} />}
      >
        {commented.items.map((doc) => (
          <RailItem
            key={doc.key}
            icon={documentKind(doc).icon}
            title={documentTitle(doc)}
            subtitle={documentSubtitle(doc)}
            mono={doc.source !== 'notes' && !(doc.source === 'spec' && doc.item.type !== 'markdown')}
            twoLines
            current={doc.key === currentKey}
            comments={countOf(doc)}
            onSelect={() => onSelect(doc.key)}
          />
        ))}
      </RailBlock>
    </RailSection>
  )
}
