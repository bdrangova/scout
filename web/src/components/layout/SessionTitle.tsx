import { ChevronDown } from 'lucide-react'
import { Tag } from '@/components/ui/tag'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { isTestRunDetail } from '@/lib/detail-kind'
import { useSessionContext } from '@/lib/session-context'
import { cn } from '@/lib/utils'
import { StatusLive } from './BarStatus'
import { SessionDetails } from './SessionDetails'
import { SEGMENT_CLASS } from './segment'

/**
 * The first segment of the bar's title-and-tabs control: the session's first ticket and its title, truncated, and a chevron. It is a button that opens the session's details (its status with the
 * review's counts, every ticket, the repository, the two branches, the "branch changed" notice). A dot on the button marks a branch change. The title is the first thing to give way when the bar is
 * short: it keeps at least eight characters, below 800px it is the ticket alone, and on a phone only the chevron stays. A hidden live region says the status when it changes.
 */
export function SessionTitle() {
  const { detail } = useSessionContext()
  const { manifest } = detail
  const [first] = manifest.tickets
  const moved = !isTestRunDetail(detail) && detail.tree.branch !== null && detail.manifest.repo.branch !== null && detail.tree.branch !== detail.manifest.repo.branch
  return (
    <>
    <Popover>
      <PopoverTrigger
        data-slot="session-title"
        aria-label={`${manifest.title}, session details`}
        title={manifest.title}
        className={cn(SEGMENT_CLASS, 'min-w-0 shrink cursor-pointer gap-2 border-l-0 font-semibold max-w-[min(34cqw,380px)] max-[520px]:gap-0')}
      >
        {first && (
          <Tag tone="blue" mono size="sm" className="shrink-0 max-[520px]:hidden">
            {first.key}
          </Tag>
        )}
        <span className={cn('min-w-[8ch] truncate max-[520px]:hidden', first && '@max-[800px]:hidden')}>{manifest.title}</span>
        <ChevronDown aria-hidden className="size-3.5! text-ink-muted" />
        {moved && <span aria-hidden title="Branch changed" className="absolute top-0.5 right-0.5 size-2 rounded-full border-fine border-hdr-chip bg-coral" />}
      </PopoverTrigger>
      <PopoverContent align="start" className="w-[360px] max-w-[92vw]">
        <SessionDetails />
      </PopoverContent>
    </Popover>
    <StatusLive />
    </>
  )
}
