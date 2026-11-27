import { ChevronsLeft } from 'lucide-react'
import { Link } from 'react-router'
import { ScoutMark } from '@/components/brand/Scout'
import { HEADER_ICON_CLASS, HEADER_INK_VARS } from '@/components/layout/AppHeader'
import { useDrawerBehaviour } from '@/components/layout/useDrawerBehaviour'
import { Button } from '@/components/ui/button'
import { useExitDelay } from '@/hooks/useExitDelay'
import { SHEET_EXIT_MS } from '@/lib/motion'
import { TooltipProvider } from '@/components/ui/tooltip'
import { WORK_ROUTE } from '@/lib/paths'
import { cn } from '@/lib/utils'
import { useAppShell } from './app-shell-context'
import { EdgeHandle } from './EdgeHandle'
import { Hint } from '@/components/ui/hint'
import { NavLinks } from './NavLinks'
import { Utilities } from './Utilities'

export const APP_SIDEBAR_ID = 'app-sidebar'

/** The Scout mark and name; in a drawer also the button that closes it. Folded to the strip it is the mark alone, and the list pages' bar shows the name beside it. */
function Header({ compact, onClose }: { compact: boolean; onClose?: () => void }) {
  return (
    <div className={cn('flex h-(--shell-h) shrink-0 items-center gap-2.5 border-b-fine border-line bg-hdr px-3 text-hdr-ink', compact && 'pr-0', HEADER_INK_VARS)}>
      {compact ? (
        <Hint label="Work" side="right">
          <Link to={WORK_ROUTE} aria-label="Work" className="flex items-center gap-2.5 rounded-lg text-inherit no-underline outline-none focus-visible:outline-2 focus-visible:outline-focus">
            <ScoutMark className="size-9" />
          </Link>
        </Hint>
      ) : (
        <Link to={WORK_ROUTE} className="flex items-center gap-2.5 rounded-lg text-inherit no-underline outline-none focus-visible:outline-2 focus-visible:outline-focus">
          <ScoutMark className="size-9" />
          <span className="text-xl font-bold tracking-[-.01em]">Scout</span>
        </Link>
      )}
      {onClose && (
        <Hint label="Close app menu" side="right">
          <Button size="icon-sm" aria-label="Close app menu" tip={false} onClick={onClose} className={cn(HEADER_ICON_CLASS, 'ml-auto')}>
            <ChevronsLeft aria-hidden />
          </Button>
        </Hint>
      )}
    </div>
  )
}

/**
 * The app sidebar of the list pages (a session has none): the Scout mark, Work and Inbox, the latest sessions under Work and the Inbox's PRs under Inbox, and the utilities at the bottom.
 * 260px, or a 48px icon strip, or (below 1024px) a drawer. The edge handle, a small round button halfway down its right border, folds it to the strip and unfolds it (`B`, also `W`). The landmark is `nav` "App".
 */
export function AppSidebar() {
  const shell = useAppShell()
  const view = shell?.sidebar.view ?? 'full'
  const drawer = view === 'hidden'
  const drawerOpen = shell?.sidebar.drawerOpen === true
  const closeDrawer = shell?.sidebar.closeDrawer
  const ref = useDrawerBehaviour(drawerOpen, closeDrawer ?? (() => {}))
  // The drawer slides away the same way it came (inert meanwhile, so nothing behind it is blocked).
  const drawerPresent = useExitDelay(drawerOpen, SHEET_EXIT_MS)
  const closing = drawerPresent && !drawerOpen
  if (!shell || (drawer && !drawerPresent)) return null

  const compact = view === 'strip'

  const panel = (
    <nav
      ref={ref}
      id={APP_SIDEBAR_ID}
      aria-label="App"
      data-slot="app-sidebar"
      data-view={view}
      tabIndex={-1}
      className={cn(
        'flex flex-col overflow-hidden bg-paper-2 outline-none',
        drawer ? cn(closing ? 'sheet-out-left' : 'sheet-in-left', 'fixed inset-y-0 left-0 z-40 w-[280px] max-w-[88vw] shadow-panel') : 'h-full w-full min-w-12',
      )}
    >
      <Header compact={compact} onClose={drawer ? closeDrawer : undefined} />
      {/* The line along the right edge starts under the header: the header runs into the page's bar with nothing between them. */}
      <div className="flex min-h-0 flex-1 flex-col border-r-fine border-line">
      <div className={cn('flex min-h-0 flex-1 flex-col gap-0.5 p-2', compact ? 'items-center' : 'overflow-y-auto')}>
        <NavLinks compact={compact} />
      </div>
      <Utilities compact={compact} className="shrink-0 border-t-fine border-line p-2" />
      </div>
    </nav>
  )

  if (!drawer) {
    return (
      <TooltipProvider delay={150}>
        <div className={cn('relative sticky top-0 z-20 h-screen shrink-0 transition-[width] duration-(--motion-base) ease-(--motion-ease)', compact ? 'w-12' : 'w-[260px]')}>
          {panel}
          {/* The nav clips its overflow, so the edge handle is its sibling, centred on the wrapper's right edge. */}
          <EdgeHandle open={!compact} onToggle={shell.sidebar.toggle} labels={{ open: 'Collapse app sidebar', closed: 'Expand app sidebar' }} shortcut="B" controls={APP_SIDEBAR_ID} />
        </div>
      </TooltipProvider>
    )
  }
  return (
    <TooltipProvider delay={150}>
      <div inert={closing} aria-hidden={closing || undefined} className="fixed inset-0 z-40">
        <button type="button" aria-label="Close app menu" onClick={closeDrawer} className={cn('absolute inset-0 bg-ink/30', closing ? 'scrim-out' : 'scrim-in')} />
        {panel}
      </div>
    </TooltipProvider>
  )
}
