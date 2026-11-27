import { Segmented, SegmentedItem } from '@/components/ui/segmented'
import { FileTypeFilter } from './FileTypeFilter'
import { FILE_FILTERS, type FileFilterState } from './useFileFilter'

/** The Changes toolbar's filters (Grid and File): verdict buckets with counts, then the file-type multiselect at the far right. */
export function FileFilterBar({ state }: { state: FileFilterState }) {
  const { filter, setFilter, counts, typeOptions, types } = state
  return (
    <>
      <Segmented aria-label="Show files" className="min-w-0 overflow-x-auto overflow-y-hidden">
        {FILE_FILTERS.map((option) => (
          <SegmentedItem
            key={option.id}
            pressed={option.id === filter}
            count={counts[option.id]}
            onClick={() => setFilter(option.id)}
            className="h-7 px-3"
          >
            {option.label}
          </SegmentedItem>
        ))}
      </Segmented>
      {typeOptions.length > 0 && (
        <div className="ml-auto">
          <FileTypeFilter options={typeOptions} selected={types.selected} onToggle={types.toggle} onClear={types.clear} />
        </div>
      )}
    </>
  )
}
