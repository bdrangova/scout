import { NotebookText } from 'lucide-react'
import { pluralize } from '@/lib/format'
import { cn } from '@/lib/utils'

/** A small mark for the live notes the agent left on a file (a Grid tile, a Diagram box): a notebook and the count; nothing at zero. */
export function NoteCount({ count, className }: { count: number; className?: string }) {
  if (count === 0) return null
  const label = pluralize(count, 'agent note')
  return (
    <span role="img" aria-label={label} title={label} data-slot="note-count" className={cn('inline-flex shrink-0 items-center gap-1 text-[11.5px] font-semibold text-ink-muted tabular-nums', className)}>
      <NotebookText aria-hidden className="size-3" />
      {count}
    </span>
  )
}
