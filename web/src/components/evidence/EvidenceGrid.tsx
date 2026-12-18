import { thumbMinWidth, useThumbSize } from '@/lib/view-prefs'
import { ThumbSizeSwitch } from './ThumbSizeSwitch'
import type { EvidenceItem } from '@scout/shared'
import { MessageSquare, Play } from 'lucide-react'
import { pluralize } from '@/lib/format'
import { evidenceUrl, splitPath } from '@/lib/paths'
import { useOpenCommentCount } from '@/lib/useOpenCommentCount'

interface EvidenceTileProps {
  item: EvidenceItem
  sessionId: string
  position: number
  onOpen: (path: string) => void
}

/** One thumbnail of the contact sheet: the picture (a video shows its first frame under a play badge), the file name and the caption; a mark counts the open comments. */
function EvidenceTile({ item, sessionId, position, onOpen }: EvidenceTileProps) {
  const open = useOpenCommentCount('evidence', item.path)
  const { name } = splitPath(item.path)
  const src = evidenceUrl(sessionId, item.path)
  return (
    <li className="min-w-0">
      <button
        type="button"
        aria-label={`Open ${name}`}
        title={item.caption}
        onClick={() => onOpen(item.path)}
        className="group flex w-full min-w-0 flex-col gap-2 rounded-xl border-fine border-line bg-surface p-2 text-left text-ink transition-colors hover:bg-paper-2 focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-focus"
      >
        <span className="relative block aspect-video w-full overflow-hidden rounded-lg border-fine border-line bg-sunken">
          {item.type === 'image' ? (
            <img src={src} alt="" loading="lazy" className="size-full object-cover" />
          ) : (
            <>
              <video src={`${src}#t=0.1`} preload="metadata" muted playsInline tabIndex={-1} className="size-full object-cover" />
              <span aria-hidden data-slot="play-badge" className="absolute inset-0 grid place-items-center">
                <span className="grid size-9 place-items-center rounded-full border-fine border-line bg-surface shadow-icon">
                  <Play className="size-4 fill-current" />
                </span>
              </span>
            </>
          )}
          {open > 0 && (
            <span
              data-slot="comment-mark"
              title={pluralize(open, 'open comment')}
              className="absolute top-1.5 right-1.5 inline-flex h-[22px] items-center gap-1 rounded-full border-fine border-line bg-surface px-2 text-xs font-bold tabular-nums"
            >
              <MessageSquare aria-hidden className="size-3" />
              {open}
              <span className="sr-only">{open === 1 ? 'open comment' : 'open comments'}</span>
            </span>
          )}
        </span>
        <span className="flex min-w-0 items-baseline gap-2 px-0.5">
          <span className="font-mono text-[11px] font-semibold text-ink-muted tabular-nums">{position}</span>
          <span className="truncate text-[13px] font-semibold">{item.caption}</span>
        </span>
      </button>
    </li>
  )
}

export interface EvidenceGridProps {
  items: readonly EvidenceItem[]
  sessionId: string
  /** Open the item in the Full view. */
  onOpen: (path: string) => void
}

/** The Evidence tab's Grid view: a contact sheet, one thumbnail per item in order. */
export function EvidenceGrid({ items, sessionId, onOpen }: EvidenceGridProps) {
  const [size] = useThumbSize()
  return (
    <div className="flex flex-col gap-2.5">
      <ThumbSizeSwitch className="self-end" />
      <ul aria-label="All evidence" data-thumb-size={size} className="m-0 grid list-none gap-3.5 p-0" style={{ gridTemplateColumns: `repeat(auto-fill, minmax(${thumbMinWidth(size, 230)}px, 1fr))` }}>
        {items.map((item, index) => (
          <EvidenceTile key={item.path} item={item} sessionId={sessionId} position={index + 1} onOpen={onOpen} />
        ))}
      </ul>
    </div>
  )
}
