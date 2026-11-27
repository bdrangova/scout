import type { Mode } from '@scout/shared'
import { LayoutGrid, PanelTop, type LucideIcon } from 'lucide-react'
import { Link, useLocation, useSearchParams } from 'react-router'
import { Kbd } from '@/components/ui/kbd'
import { Segmented } from '@/components/ui/segmented'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { modeSearch } from '@/lib/mode'
import { useSessionContext } from '@/lib/session-context'
import { cn } from '@/lib/utils'
import { rememberView, viewOf, type ViewScope } from '@/lib/view-memory'

/** Grid | Full, the same two words, icons and keys as the Spec, Evidence and Review switches; `scroll` and `swipe` are both the stored words for Full. */
const OPTIONS: readonly { mode: Mode; view: 'grid' | 'full'; label: string; key: string; Icon: LucideIcon }[] = [
  { mode: 'grid', view: 'grid', label: 'Grid', key: 'G', Icon: LayoutGrid },
  { mode: 'swipe', view: 'full', label: 'Full', key: 'F', Icon: PanelTop },
]

/**
 * Grid | Full for a PR review's Findings and Summary pages, in the session bar (icons below `xl`, icons and words from `xl`; `Segmented`
 * look, links inside). Writes `?mode=` on the current page, replacing the history entry, and remembers the choice per page and session
 * like the other switches. `fullMode` is the word the page stores for Full (`swipe` for the Findings deck, `scroll` for the Summary).
 * Needs a `TooltipProvider`.
 */
export function ModeToggle({ scope, fullMode }: { scope: Extract<ViewScope, 'findings' | 'summary'>; fullMode: Extract<Mode, 'swipe' | 'scroll'> }) {
  const { sessionId } = useSessionContext()
  const { pathname } = useLocation()
  const [searchParams] = useSearchParams()
  const current = viewOf(searchParams, scope, sessionId)

  return (
    <Segmented aria-label={scope === 'findings' ? 'Findings view' : 'Summary view'} data-slot="mode-toggle">
      {OPTIONS.map(({ mode, view, label, key, Icon }) => {
        const active = view === current
        return (
          <Tooltip key={view}>
            <TooltipTrigger
              render={
                <Link
                  to={{ pathname, search: modeSearch(searchParams, view === 'full' ? fullMode : mode) }}
                  replace
                  onClick={() => rememberView(scope, sessionId, view)}
                  aria-label={label}
                  title={`${label} (${key})`}
                  aria-current={active ? 'true' : undefined}
                  className={cn(
                    'inline-flex h-[26px] items-center justify-center gap-1.5 rounded-sm px-[9px] max-[520px]:px-[7px] text-[12.5px] font-bold text-ink xl:px-[11px] transition-colors hover:bg-hover',
                    'relative z-[1] aria-[current=true]:bg-transparent aria-[current=true]:text-on-selected aria-[current=true]:hover:bg-transparent',
                  )}
                />
              }
            >
              <Icon className="size-[15px]" aria-hidden />
              <span aria-hidden className="hidden xl:inline">
                {label}
              </span>
            </TooltipTrigger>
            <TooltipContent side="bottom">
              {label}
              <Kbd>{key}</Kbd>
            </TooltipContent>
          </Tooltip>
        )
      })}
    </Segmented>
  )
}
