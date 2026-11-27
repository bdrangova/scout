import { Link } from 'react-router'
import { ScoutMark } from '@/components/brand/Scout'
import { HEADER_INK_VARS } from '@/components/layout/AppHeader'
import { AgentToggle } from '@/components/shell/AgentToggle'
import { AppMenuButton } from '@/components/shell/AppMenuButton'
import { useAppShell } from '@/components/shell/app-shell-context'
import { TooltipProvider } from '@/components/ui/tooltip'
import { WORK_ROUTE } from '@/lib/paths'
import { cn } from '@/lib/utils'

/**
 * The bar of the list pages: the session bar's height (`--shell-h`) and colour. Navigation and the utilities live in the app sidebar, so it holds
 * only the sidebar's button and the wordmark below 1024px (where the sidebar is a drawer), the name alone while the sidebar is folded to its strip, and the Agent button at the far right.
 */
export function SessionsBar() {
  const folded = useAppShell()?.sidebar.view === 'strip'
  return (
    <TooltipProvider delay={150}>
      <header
        data-slot="session-bar"
        className={cn('@container flex min-h-(--shell-h) items-center gap-3 border-b-fine border-line bg-hdr px-5 py-2 text-hdr-ink max-lg:px-3.5', HEADER_INK_VARS)}
      >
        <AppMenuButton />
        <Link
          to={WORK_ROUTE}
          className={cn(
            'flex shrink-0 items-center gap-2.5 rounded-lg text-xl font-bold tracking-[-.01em] text-inherit no-underline outline-none focus-visible:outline-2 focus-visible:outline-focus',
            // From 1024px the sidebar's header has the mark and the name; folded to its strip it keeps the mark only, so the name stays here, right beside it.
            folded ? 'lg:-ml-2.5' : 'lg:hidden',
          )}
        >
          <ScoutMark className={cn('size-9', folded && 'lg:hidden')} />
          Scout
        </Link>
        <div className="ml-auto flex items-center gap-3">
          <AgentToggle roomy />
        </div>
      </header>
    </TooltipProvider>
  )
}
