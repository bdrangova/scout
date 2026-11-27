import { GalleryHorizontal, LayoutGrid, Workflow, type LucideIcon } from 'lucide-react'
import { Segmented, SegmentedItem } from '@/components/ui/segmented'
import { CHANGES_MODE_LABELS, CHANGES_MODES, type ChangesMode } from '@/lib/mode'

const ICONS: Record<ChangesMode, LucideIcon> = { diagram: Workflow, grid: LayoutGrid, swipe: GalleryHorizontal }

/** The hotkey each view's tooltip names (`S` also opens the File view outside the diagram). */
const KEYS: Record<ChangesMode, string> = { diagram: 'D', grid: 'G', swipe: 'F' }

/** Diagram | Grid | File: three views of the same changed files, at the left of the Changes toolbar row. */
export function ChangesViewSwitch({ mode, onChange }: { mode: ChangesMode; onChange: (mode: ChangesMode) => void }) {
  return (
    <Segmented aria-label="Changes view" data-slot="changes-view-switch">
      {CHANGES_MODES.map((candidate) => {
        const Icon = ICONS[candidate]
        const label = CHANGES_MODE_LABELS[candidate]
        return (
          <SegmentedItem key={candidate} pressed={candidate === mode} title={`${label} (${KEYS[candidate]})`} onClick={() => onChange(candidate)}>
            <Icon aria-hidden />
            <span className="@max-[880px]:sr-only">{label}</span>
          </SegmentedItem>
        )
      })}
    </Segmented>
  )
}
