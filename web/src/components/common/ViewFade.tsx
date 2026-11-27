import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

/**
 * Wraps the part of a page that changes when the reader switches view (a tab, Grid / Full, Diagram / Grid / File): when `view` changes the wrapper
 * is a new element and its content fades in over 120ms, opacity only (`view-fade` in index.css; off until the first key or click, and with reduced motion).
 * `className` is the wrapper's layout (flex sizing), so putting it in the page does not change how the page lays out.
 */
export function ViewFade({ view, className, children }: { view: string; className?: string; children: ReactNode }) {
  return (
    <div key={view} data-slot="view-fade" className={cn('view-fade', className)}>
      {children}
    </div>
  )
}
