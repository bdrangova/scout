import { CircleAlert, Check, Copy, Send } from 'lucide-react'
import { HEADER_CHIP_CLASS } from '@/components/layout/AppHeader'
import { usePrReview } from '@/components/prreview/pr-review-context'
import { useSessionSummary } from '@/components/layout/useSessionSummary'
import { Button } from '@/components/ui/button'
import { Kbd } from '@/components/ui/kbd'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { pluralize } from '@/lib/format'
import { cn } from '@/lib/utils'
import { useSendSheet } from './send-context'
import { SEND_SHEET_ID } from './SendSheet'
import { useSendCount } from './useSendCount'

type Signal = 'ready' | 'failed' | null

/** The button's own signal: green with a check when the review is ready to send, red with an alert when the last send failed. */
const SIGNAL_CLASS: Record<NonNullable<Signal>, string> = {
  ready: 'border-fill-line bg-st-ready text-paper hover:bg-st-ready hover:text-paper',
  failed: 'border-fill-line bg-red-solid text-on-red hover:bg-red-solid hover:text-on-red',
}

/** The raised Send button at the right of the bar: the number of items a send would carry, and the sheet's toggle (`S`, also `4`). */
export function SendButton() {
  const sheet = useSendSheet()
  const count = useSendCount()
  const { status } = useSessionSummary()
  // A PR review only copies its comments, so its button says so.
  const copyOnly = usePrReview() !== null
  if (!sheet) return null
  const signal: Signal = sheet.send.sendError !== null ? 'failed' : status === 'ready' ? 'ready' : null
  const Icon = signal === 'ready' ? Check : signal === 'failed' ? CircleAlert : copyOnly ? Copy : Send
  const words = [
    copyOnly ? 'Copy review comments' : 'Send',
    ...(signal === 'ready' ? [copyOnly ? 'ready to copy' : 'ready to send'] : signal === 'failed' ? ['last send failed'] : []),
    ...(count > 0 ? [pluralize(count, 'item')] : []),
  ]
  const label = words.join(', ')
  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <Button
            size="sm"
            aria-label={label}
            aria-expanded={sheet.open}
            aria-controls={SEND_SHEET_ID}
            data-signal={signal ?? undefined}
            onClick={() => sheet.setOpen(!sheet.open)}
            className={cn(HEADER_CHIP_CLASS, 'gap-1.5 px-3 max-[520px]:px-2.5', signal && SIGNAL_CLASS[signal], sheet.open && !signal && 'bg-hdr-ink text-hdr-chip hover:bg-hdr-ink hover:text-hdr-chip')}
          />
        }
      >
        <Icon aria-hidden className={cn('size-[15px]', signal && 'stroke-[3]')} />
        <span className="max-[520px]:sr-only">{copyOnly ? 'Copy' : 'Send'}</span>
        {count > 0 && (
          <span aria-hidden className="inline-grid h-[18px] min-w-[18px] place-items-center rounded-full bg-ink px-1 text-[11px] font-bold text-paper tabular-nums">
            {count}
          </span>
        )}
      </TooltipTrigger>
      <TooltipContent side="bottom">
        {copyOnly ? 'Copy review comments' : 'Send review'}
        <Kbd>S</Kbd>
      </TooltipContent>
    </Tooltip>
  )
}
