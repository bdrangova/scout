import type { ReactNode } from 'react'
import type { ChangesMode } from '@/lib/mode'
import { PageToolbar } from '@/components/common/PageToolbar'
import { ChangesViewSwitch } from './ChangesViewSwitch'

export interface ChangesToolbarProps {
  mode: ChangesMode
  onMode: (mode: ChangesMode) => void
  /** Gets the element the Diagram view renders its path and counts into (null when it goes away). */
  slotRef: (element: HTMLElement | null) => void
  /** Grid and File: the status filters and the file types menu. */
  filters: ReactNode
}

/** The Changes page's one toolbar row: the view switch, then the status filters and file types (Grid, File) or the diagram's path (Diagram). */
export function ChangesToolbar({ mode, onMode, slotRef, filters }: ChangesToolbarProps) {
  return (
    <PageToolbar aria-label="Changes" data-slot="changes-toolbar">
      <ChangesViewSwitch mode={mode} onChange={onMode} />
      {mode === 'diagram' ? <div ref={slotRef} className="flex min-w-0 flex-1 items-center" /> : filters}
    </PageToolbar>
  )
}
