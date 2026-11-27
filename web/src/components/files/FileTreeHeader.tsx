import { ChevronsDownUp, ChevronsUpDown } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'

interface FileTreeHeaderProps {
  count: number
  /** Files listed while a filter narrows the tree: the badge reads `shown of count`. */
  shown?: number
  /** Every folder is open, so the one toggle offers to collapse; otherwise it expands everything. */
  allExpanded: boolean
  /** Disabled while filtering (the matches decide what is open). */
  disabled?: boolean
  onExpandAll: () => void
  onCollapseAll: () => void
}

/** `Files · 12` and the single expand/collapse-all toggle. Same row as the Packages outline's header, so the rail does not jump between the views. */
export function FileTreeHeader({ count, shown, allExpanded, disabled = false, onExpandAll, onCollapseAll }: FileTreeHeaderProps) {
  const label = allExpanded ? 'Collapse all' : 'Expand all'
  const Icon = allExpanded ? ChevronsDownUp : ChevronsUpDown
  return (
    <div className="mb-2.5 flex h-7 shrink-0 items-center gap-2 pl-1">
      <strong className="text-[15px] font-bold">Files</strong>
      <Badge>{shown === undefined ? count : `${shown} of ${count}`}</Badge>
      <Button
          variant="ghost"
          size="icon-sm"
          className="ml-auto size-7 rounded-md"
          aria-label={label}
          title={`${label} folders`}
          disabled={disabled}
          onClick={allExpanded ? onCollapseAll : onExpandAll}
        >
          <Icon aria-hidden className="size-3.5" />
      </Button>
    </div>
  )
}
