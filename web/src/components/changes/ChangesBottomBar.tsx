import type { ReactNode } from 'react'

export interface ChangesBottomBarProps {
  /** The commits timeline, compact, on the left. */
  timeline: ReactNode
  /** Diagram view only: gets the element the grouping switch is rendered into (null when it goes away). */
  groupsRef: ((element: HTMLElement | null) => void) | null
}

/** The Changes page's one slim bottom bar: the commit timeline on the left, the diagram's grouping switch on the right. */
export function ChangesBottomBar({ timeline, groupsRef }: ChangesBottomBarProps) {
  return (
    <div data-slot="changes-bottom-bar" className="flex h-10 shrink-0 items-center gap-4 border-t-fine border-line bg-paper px-4 md:px-6">
      <div className="min-w-0 flex-1">{timeline}</div>
      {groupsRef !== null && <div ref={groupsRef} className="flex shrink-0 items-center gap-2" />}
    </div>
  )
}
