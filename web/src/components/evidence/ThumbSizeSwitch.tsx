import { Segmented, SegmentedItem } from '@/components/ui/segmented'
import { THUMB_SIZES, useThumbSize } from '@/lib/view-prefs'

const LABEL = { small: 'S', medium: 'M', large: 'L' } as const
const TITLE = { small: 'Small tiles', medium: 'Medium tiles', large: 'Large tiles' } as const

/** Small / medium / large tiles for the scenario and evidence grids; remembered. */
export function ThumbSizeSwitch({ className }: { className?: string }) {
  const [size, setSize] = useThumbSize()
  return (
    <Segmented aria-label="Tile size" className={className}>
      {THUMB_SIZES.map((s) => (
        <SegmentedItem key={s} pressed={size === s} aria-label={TITLE[s]} title={TITLE[s]} onClick={() => setSize(s)}>
          {LABEL[s]}
        </SegmentedItem>
      ))}
    </Segmented>
  )
}
