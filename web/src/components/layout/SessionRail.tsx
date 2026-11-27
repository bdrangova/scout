import { EdgeHandle } from '@/components/shell/EdgeHandle'
import { Utilities } from '@/components/shell/Utilities'
import { useExitDelay } from '@/hooks/useExitDelay'
import { SHEET_EXIT_MS } from '@/lib/motion'
import { cn } from '@/lib/utils'
import { RailResizeHandle } from './RailResizeHandle'
import { RailSlotOutlet } from './RailSlot'
import { useSidebar } from './sidebar-context'
import { useDrawerBehaviour } from './useDrawerBehaviour'
import { useRailWidth } from './useRailWidth'

/** Sticky under the bar (`--shell-h`, see index.css). */
const BELOW_BAR = 'sticky top-(--shell-h) h-[calc(100dvh-var(--shell-h))]'

/**
 * The rail beside every session page: only the block the page puts in (`RailSection`), its own list (the file tree, packages, documents,
 * evidence). The session's identity and the review's progress live in the bar. Sticky beside the content at 1024px and up,
 * resizable from 296px to a third of the window (`useRailWidth`), hidden and shown by the edge handle on its right border (and `B`); below that a 296px left drawer,
 * opened and closed by the bar's toggle.
 */
export function SessionRail() {
  const { desktop, open, close, toggle } = useSidebar()
  const railWidth = useRailWidth()
  const ref = useDrawerBehaviour(open && !desktop, close)
  // Folding away keeps the panel mounted for a moment (see below); where motion is off it goes at once.
  const present = useExitDelay(open, 180)
  // The drawer below 1024px slides away the same way (inert meanwhile, so nothing behind it is blocked).
  const drawerPresent = useExitDelay(open && !desktop, SHEET_EXIT_MS)
  const closing = drawerPresent && !open

  // The same round button as the app sidebar's: on the wrapper's right border while it is open, on the window's left edge once it has folded to zero width.
  const handle = (
    <EdgeHandle open={open} onToggle={toggle} labels={{ open: 'Hide sidebar', closed: 'Show sidebar' }} shortcut="B" controls="session-rail" className="right-auto left-[max(0px,calc(100%-14px))] translate-x-0" />
  )

  const panel = (
    <aside
      ref={ref}
      id="session-rail"
      aria-label="Session panel"
      tabIndex={-1}
      className={cn(
        'relative flex shrink-0 flex-col overflow-hidden border-r-fine border-line bg-paper-2 outline-none',
        desktop ? 'h-full' : cn(closing ? 'sheet-out-left' : 'sheet-in-left', 'absolute inset-y-0 left-0 w-[296px] max-w-[88vw] shadow-panel'),
      )}
      style={desktop ? { width: railWidth.width } : undefined}
      inert={!open}
    >
      <RailSlotOutlet />
      {/* The same last row as the app sidebar's. */}
      <Utilities className="shrink-0 border-t-fine border-line p-2" />
      {desktop && <RailResizeHandle {...railWidth} />}
    </aside>
  )

  // The wrapper's width is what animates (0 when folded); the panel inside keeps its own width and is clipped, so its content never reflows while it folds.
  if (desktop) {
    return (
      <div data-slot="rail-wrap" className={cn('relative z-10 shrink-0 transition-[width] duration-(--motion-base) ease-(--motion-ease)', BELOW_BAR)} style={{ width: open ? railWidth.width : 0 }}>
        <div className="h-full w-full overflow-hidden">{present && panel}</div>
        {handle}
      </div>
    )
  }
  if (!drawerPresent) return null
  return (
    <div inert={closing} aria-hidden={closing || undefined} className="fixed inset-x-0 top-(--shell-h) bottom-0 z-30">
      <button type="button" aria-label="Close sidebar" onClick={close} className={cn('absolute inset-0 bg-ink/30', closing ? 'scrim-out' : 'scrim-in')} />
      {panel}
    </div>
  )
}
