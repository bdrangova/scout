import type { ComponentProps } from 'react'
import { cn } from '@/lib/utils'

/**
 * The one toolbar row under the session bar on Changes, Spec, Evidence and a test run's Review: a 51px minimum (so the first content row sits at the same
 * height whichever tab is open), the same padding and gaps, a fine line underneath. `aria-label` names it; the controls are its children.
 */
export function PageToolbar({ className, ...props }: ComponentProps<'div'> & { 'aria-label': string }) {
  return <div role="toolbar" className={cn('@container flex h-[51px] shrink-0 items-center gap-x-3 overflow-x-auto overflow-y-hidden border-b-fine border-line px-4 py-2 [scrollbar-width:none] md:px-6 [&::-webkit-scrollbar]:hidden', className)} {...props} />
}
