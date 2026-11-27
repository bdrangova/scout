import type { ReactElement, ReactNode } from 'react'
import { Kbd } from '@/components/ui/kbd'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'

export interface HintProps {
  /** The words; an icon-only control's `aria-label` carries the same ones. */
  label: ReactNode
  /** The control's key, shown as a key cap after the words. */
  shortcut?: string
  /** More to show after the key (a custom hint); most callers need only `label` and `shortcut`. */
  keys?: ReactNode
  side?: 'top' | 'right' | 'bottom' | 'left'
  children: ReactElement
}

/** The one tooltip for icon-only controls (never the native `title`): the control's name, with its key when it has one. */
export function Hint({ label, shortcut, keys, side = 'top', children }: HintProps) {
  return (
    <Tooltip>
      <TooltipTrigger render={children} />
      <TooltipContent side={side}>
        {label}
        {shortcut && <Kbd>{shortcut}</Kbd>}
        {keys}
      </TooltipContent>
    </Tooltip>
  )
}
