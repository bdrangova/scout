import { Terminal } from 'lucide-react'
import { HEADER_CHIP_CLASS } from '@/components/layout/AppHeader'
import { Button } from '@/components/ui/button'
import { Kbd } from '@/components/ui/kbd'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { cn } from '@/lib/utils'
import { useAppShell } from './app-shell-context'

/**
 * The bar's far-right "Agent" button: shows and hides the right dock (`E`). Needs a `TooltipProvider` and a bar that is an `@container`; absent outside the app shell
 * and below 1024px, where the dock does not exist. The label shows when the bar is wide enough (`roomy`: a bar with little else in it, such as the list pages'); otherwise it is the icon.
 */
export function AgentToggle({ roomy = false }: { roomy?: boolean }) {
  const dock = useAppShell()?.dock
  if (!dock) return null
  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <Button
            size="sm"
            aria-label="Agent"
            aria-expanded={dock.open}
            aria-controls="agent-dock"
            onClick={dock.toggle}
            className={cn(HEADER_CHIP_CLASS, 'max-lg:hidden aria-expanded:bg-hdr-ink aria-expanded:text-hdr-chip', roomy ? 'px-2.5 @max-[640px]:w-(--header-control-h) @max-[640px]:px-0' : 'w-(--header-control-h) px-0 @min-[1500px]:w-auto @min-[1500px]:px-2.5')}
          />
        }
      >
        <Terminal aria-hidden />
        <span className={roomy ? '@max-[640px]:sr-only' : 'sr-only @min-[1500px]:not-sr-only'}>Agent</span>
      </TooltipTrigger>
      <TooltipContent side="bottom">
        {dock.open ? 'Hide the Agent dock' : 'Show the Agent dock'}
        <Kbd>E</Kbd>
      </TooltipContent>
    </Tooltip>
  )
}
