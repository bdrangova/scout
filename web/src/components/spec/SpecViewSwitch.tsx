import { LayoutGrid, PanelTop, type LucideIcon } from 'lucide-react'
import { Segmented, SegmentedItem } from '@/components/ui/segmented'
import { SPEC_VIEW_LABELS, SPEC_VIEWS, type SpecView } from '@/lib/spec-view'

const ICONS: Record<SpecView, LucideIcon> = { grid: LayoutGrid, full: PanelTop }

/** The hotkey each view's tooltip names. */
const KEYS: Record<SpecView, string> = { grid: 'G', full: 'F' }

/** Grid | Full: the two views of the Spec tab, the Evidence tab and a test run's Review, the same switch as the Changes tab's. `label` names the group (`Spec view`). */
export function SpecViewSwitch({ view, onChange, label = 'Spec view' }: { view: SpecView; onChange: (view: SpecView) => void; label?: string }) {
  return (
    <Segmented aria-label={label} data-slot="spec-view-switch">
      {SPEC_VIEWS.map((candidate) => {
        const Icon = ICONS[candidate]
        const text = SPEC_VIEW_LABELS[candidate]
        return (
          <SegmentedItem key={candidate} pressed={candidate === view} title={`${text} (${KEYS[candidate]})`} onClick={() => onChange(candidate)}>
            <Icon aria-hidden />
            <span className="@max-[880px]:sr-only">{text}</span>
          </SegmentedItem>
        )
      })}
    </Segmented>
  )
}
