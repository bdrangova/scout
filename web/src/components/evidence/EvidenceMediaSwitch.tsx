import { Film, Image, Layers, type LucideIcon } from 'lucide-react'
import { Segmented, SegmentedItem } from '@/components/ui/segmented'
import { EVIDENCE_MEDIA, EVIDENCE_MEDIA_LABELS, type EvidenceMedia } from './evidence-media'

const ICONS: Record<EvidenceMedia, LucideIcon> = { all: Layers, images: Image, videos: Film }

export interface EvidenceMediaSwitchProps {
  media: EvidenceMedia
  counts: Record<EvidenceMedia, number>
  onChange: (media: EvidenceMedia) => void
}

/** All | Images | Videos: narrows the Evidence tab (rail, grid, previous/next) to one kind of capture. */
export function EvidenceMediaSwitch({ media, counts, onChange }: EvidenceMediaSwitchProps) {
  return (
    <Segmented aria-label="Show" data-slot="evidence-media-switch">
      {EVIDENCE_MEDIA.map((candidate) => {
        const Icon = ICONS[candidate]
        return (
          <SegmentedItem key={candidate} pressed={candidate === media} count={counts[candidate]} title={EVIDENCE_MEDIA_LABELS[candidate]} onClick={() => onChange(candidate)}>
            <Icon aria-hidden />
            <span className="@max-[880px]:sr-only">{EVIDENCE_MEDIA_LABELS[candidate]}</span>
          </SegmentedItem>
        )
      })}
    </Segmented>
  )
}
