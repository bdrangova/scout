import { PanelLeftClose, PanelLeftOpen } from 'lucide-react'
import { Kbd } from '@/components/ui/kbd'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { HeaderIconButton } from './AppHeader'
import { useSidebar } from './sidebar-context'

/** Below 1024px the bar's button that opens the rail as a drawer. From 1024px up the rail's edge handle hides and shows it, so this draws nothing. */
export function SidebarToggle() {
  const { desktop, open, toggle } = useSidebar()
  if (desktop) return null
  const label = open ? 'Hide sidebar' : 'Show sidebar'
  const Icon = open ? PanelLeftClose : PanelLeftOpen
  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <HeaderIconButton
            aria-label={label}
            tip={false}
            aria-expanded={open}
            aria-controls="session-rail"
            onClick={toggle}
            className="aria-expanded:bg-hdr-ink aria-expanded:text-hdr-chip"
          />
        }
      >
        <Icon aria-hidden />
      </TooltipTrigger>
      <TooltipContent side="bottom">
        {label}
        <Kbd>B</Kbd>
      </TooltipContent>
    </Tooltip>
  )
}
