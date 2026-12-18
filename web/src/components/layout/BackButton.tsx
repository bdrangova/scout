import { ArrowLeft } from 'lucide-react'
import { Link } from 'react-router'
import { Hint } from '@/components/ui/hint'
import { currentBackTarget } from '@/lib/back-target'
import { cn } from '@/lib/utils'
import { HEADER_ICON_CLASS } from './AppHeader'
import { useShellConfig } from './shell-config'

/** The bar's way back to the page the session was opened from (Work, a work item, the Inbox): one arrow, no text. Opened from a link, a PR review goes back to the Inbox, everything else to Work. */
export function BackButton() {
  const { kind } = useShellConfig()
  const { to, label } = currentBackTarget(kind === 'pr-review')
  return (
    <Hint label={label} side="bottom">
      <Link
        to={to}
        aria-label={label}
        data-slot="back-button"
        className={cn('grid shrink-0 place-items-center border-fine border-line no-underline outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus [&_svg]:size-4', HEADER_ICON_CLASS)}
      >
        <ArrowLeft aria-hidden />
      </Link>
    </Hint>
  )
}
