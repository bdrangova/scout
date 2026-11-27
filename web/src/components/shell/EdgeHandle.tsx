import { ChevronLeft, ChevronRight } from 'lucide-react'
import { Kbd } from '@/components/ui/kbd'
import { cn } from '@/lib/utils'
import { Hint } from '@/components/ui/hint'

interface EdgeHandleProps {
  /** The sidebar is showing: the chevron points left (collapse), otherwise right (expand). */
  open: boolean
  onToggle: () => void
  /** The button's name while open and while closed. */
  labels: { open: string; closed: string }
  /** The key that does the same, shown in the tooltip. */
  shortcut: string
  /** The id of the sidebar it controls. */
  controls: string
  className?: string
}

/**
 * The small round button on a sidebar's right border (28px, a solid fill that is never see-through, a fine line and a small hard shadow, one chevron) that
 * collapses and expands it. Put it as a sibling of the sidebar inside a `relative` wrapper (the sidebar clips its own overflow); it is
 * centred on the wrapper's right edge and halfway down, and `className` can move it (the closed rail's handle sits on the viewport's left edge).
 */
export function EdgeHandle({ open, onToggle, labels, shortcut, controls, className }: EdgeHandleProps) {
  const label = open ? labels.open : labels.closed
  const Chevron = open ? ChevronLeft : ChevronRight
  return (
    <Hint label={label} keys={<Kbd>{shortcut}</Kbd>} side="right">
      <button
        type="button"
        aria-label={label}
        aria-expanded={open}
        aria-controls={controls}
        onClick={onToggle}
        data-slot="edge-handle"
        className={cn(
          'absolute top-1/2 right-0 z-20 grid size-7 translate-x-1/2 -translate-y-1/2 cursor-pointer place-items-center rounded-full border-fine border-line bg-surface text-ink-muted shadow-icon outline-none',
          // Always a solid fill, hovered too: it sits over the border and whatever the page shows behind it.
          'hover:bg-paper-2 hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus',
          className,
        )}
      >
        <Chevron aria-hidden className="size-3.5" />
      </button>
    </Hint>
  )
}
