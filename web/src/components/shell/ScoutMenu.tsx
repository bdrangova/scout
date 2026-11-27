import { ChevronDown } from 'lucide-react'
import { useState } from 'react'
import { Link, useLocation } from 'react-router'
import { ScoutMark } from '@/components/brand/Scout'
import { Hint } from '@/components/ui/hint'
import { Kbd } from '@/components/ui/kbd'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { WORK_ROUTE } from '@/lib/paths'
import { useHotkeys } from '@/lib/useHotkeys'
import { NavLinks } from './NavLinks'

/**
 * A session has no app sidebar (only its own rail on the left), so the way out is here: the Scout mark at the far left of the session bar goes to Work (the home page) and the chevron beside it opens
 * Work with its latest sessions and Inbox with its PRs (the utilities, Skills, Keyboard shortcuts, Settings and Theme, are at the bottom of the session rail). `W` toggles it (on the list pages `W` is
 * the app sidebar's). It stays open while View more or a fold chevron is used and closes when a link is followed.
 */
export function ScoutMenu() {
  // Open for the page it was opened on: going to another page closes it.
  const { pathname } = useLocation()
  const [openOn, setOpenOn] = useState<string | null>(null)
  const open = openOn === pathname
  const setOpen = (next: boolean) => setOpenOn(next ? pathname : null)
  useHotkeys({ toggleAppSidebar: () => setOpen(!open) })
  const close = () => setOpen(false)
  return (
    <Popover open={open} onOpenChange={setOpen}>
      {/* Pulled left so the mark sits 12px from the window edge, exactly where the app sidebar's header has it on the list pages. */}
      <div className="-ml-2.5 flex shrink-0 items-center max-lg:-ml-1 max-[520px]:ml-0">
        <Hint label="Work" side="bottom">
          <Link
            to={WORK_ROUTE}
            aria-label="Work"
            className="flex h-(--header-control-h) items-center rounded-(--header-control-r) px-0.5 outline-none hover:bg-hdr-chip/40 focus-visible:outline-2 focus-visible:outline-focus"
          >
            <ScoutMark className="size-9" />
          </Link>
        </Hint>
        <Tooltip>
          <TooltipTrigger
            render={
              <PopoverTrigger
                aria-label="Scout menu"
                className="flex h-(--header-control-h) w-5 max-[520px]:w-4 shrink-0 cursor-pointer items-center justify-center rounded-(--header-control-r) border-0 bg-transparent p-0 text-hdr-ink outline-none hover:bg-hdr-chip/40 focus-visible:outline-2 focus-visible:outline-focus aria-expanded:bg-hdr-chip/40"
              />
            }
          >
            <ChevronDown aria-hidden className="size-3.5" />
          </TooltipTrigger>
          <TooltipContent side="bottom">
            Scout menu
            <Kbd>W</Kbd>
          </TooltipContent>
        </Tooltip>
      </div>
      <PopoverContent align="start" className="max-h-[min(36rem,calc(100dvh-var(--shell-h)-1rem))] w-72 gap-1 overflow-y-auto p-2">
        <nav aria-label="Scout" className="flex flex-col gap-0.5">
          <NavLinks onNavigate={close} />
        </nav>
      </PopoverContent>
    </Popover>
  )
}
