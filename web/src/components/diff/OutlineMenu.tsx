import type { FileOutline, OutlineItem } from '@scout/shared'
import { ChevronRight, FoldVertical, ListTree, UnfoldVertical } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { cn } from '@/lib/utils'
import { foldable, unchangedRanges, type FoldRange } from './outline'

const DOT: Record<OutlineItem['change'], string> = { added: 'bg-st-a', changed: 'bg-st-m', unchanged: 'bg-ink-muted/40' }
const CHANGE_LABEL: Record<OutlineItem['change'], string> = { added: 'added', changed: 'changed', unchanged: 'unchanged' }

export interface OutlineMenuProps {
  outline: FileOutline
  folded: readonly FoldRange[]
  onJump: (item: OutlineItem) => void
  onToggleFold: (item: OutlineItem) => void
  onFoldUnchanged: () => void
  onUnfoldAll: () => void
}

/**
 * The file's functions, classes and types in order, each marked added, changed or unchanged: click one to scroll to it, or fold it away.
 * "Fold unchanged" folds every function the change did not touch in one go.
 */
export function OutlineMenu({ outline, folded, onJump, onToggleFold, onFoldUnchanged, onUnfoldAll }: OutlineMenuProps) {
  const changed = outline.items.filter((i) => i.change !== 'unchanged').length
  const unchanged = unchangedRanges(outline.items).length
  return (
    <Popover>
      <PopoverTrigger render={<Button size="sm" className="h-7 gap-1 rounded-md bg-surface px-2 text-xs" aria-label={`Outline: ${outline.items.length} declarations, ${changed} changed`} title="Outline" />}>
        <ListTree aria-hidden className="size-3.5" />
        Outline
        {folded.length > 0 && <span className="font-mono text-[11px] text-ink-muted">· {folded.length} folded</span>}
      </PopoverTrigger>
      <PopoverContent align="end" className="flex max-h-[60vh] w-80 flex-col gap-2 overflow-hidden p-2">
        <div className="flex items-center gap-1.5">
          <Button size="sm" className="h-7 flex-1 gap-1 text-xs" disabled={unchanged === 0} onClick={onFoldUnchanged}>
            <FoldVertical aria-hidden className="size-3.5" />
            Fold unchanged ({unchanged})
          </Button>
          <Button size="sm" className="h-7 flex-1 gap-1 text-xs" disabled={folded.length === 0} onClick={onUnfoldAll}>
            <UnfoldVertical aria-hidden className="size-3.5" />
            Unfold all
          </Button>
        </div>
        <ul aria-label="Declarations" className="m-0 flex min-h-0 list-none flex-col overflow-y-auto p-0">
          {outline.items.map((item) => {
            const isFolded = folded.some((f) => f.start === item.start)
            return (
              <li key={`${item.start}:${item.name}`} className="flex items-center gap-1" style={{ paddingLeft: item.depth * 14 }}>
                <button
                  type="button"
                  className="flex min-w-0 flex-1 items-center gap-2 rounded-md px-1.5 py-1 text-left text-xs hover:bg-hover"
                  aria-label={`${item.name}, ${CHANGE_LABEL[item.change]}, line ${item.start}`}
                  onClick={() => onJump(item)}
                >
                  <span aria-hidden className={cn('size-2 shrink-0 rounded-full', DOT[item.change])} />
                  <span className={cn('min-w-0 flex-1 truncate font-mono', item.change === 'unchanged' && 'text-ink-muted')}>{item.name}</span>
                  <span className="font-mono text-[11px] text-ink-muted tabular-nums">{item.start}</span>
                </button>
                {foldable(item) && (
                  <Button size="icon-sm" variant="ghost" className="size-6" aria-label={`${isFolded ? 'Unfold' : 'Fold'} ${item.name}`} aria-pressed={isFolded} onClick={() => onToggleFold(item)}>
                    <ChevronRight aria-hidden className={cn('size-3.5 transition-transform', !isFolded && 'rotate-90')} />
                  </Button>
                )}
              </li>
            )
          })}
          {outline.removed.map((r) => (
            <li key={`removed:${r.line}:${r.name}`} className="flex items-center gap-2 px-1.5 py-1 text-xs text-ink-muted">
              <span aria-hidden className="size-2 shrink-0 rounded-full bg-st-d" />
              <span className="min-w-0 flex-1 truncate font-mono line-through">{r.name}</span>
              <span className="text-[11px]">removed</span>
            </li>
          ))}
        </ul>
        <p className="m-0 px-1.5 text-[11px] text-ink-muted">Dot colours match the file list (added, changed); faint means unchanged. Jumping to unchanged code turns on the whole file.</p>
      </PopoverContent>
    </Popover>
  )
}
