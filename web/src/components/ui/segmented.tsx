import { createContext, useContext, type ComponentProps, type ReactNode, type RefObject } from 'react'
import { useSlidingIndicator } from '@/lib/useSlidingIndicator'
import { cn } from '@/lib/utils'

type SegmentedVariant = 'seg' | 'pills'

const SegmentedContext = createContext<SegmentedVariant>('seg')

interface SegmentedProps extends ComponentProps<'div'> {
  /** `seg`: one boxed control with small flat buttons. `pills`: loose rounded pills with a gap. */
  variant?: SegmentedVariant
  /** Required: what the group chooses (read by screen readers). */
  'aria-label': string
}

/** A flat chooser: line only, the selected item is filled ink. Children are `SegmentedItem`s. */
function Segmented({ className, variant = 'seg', children, ...props }: SegmentedProps) {
  const { container, indicator } = useSlidingIndicator<HTMLDivElement>('[aria-pressed="true"], [aria-current="true"]')
  return (
    <SegmentedContext value={variant}>
      <div
        ref={container}
        role="group"
        data-slot="segmented"
        data-variant={variant}
        className={cn(
          variant === 'seg'
            ? 'relative inline-flex gap-0.5 rounded-lg border-fine border-line bg-surface p-0.5'
            : 'flex flex-wrap items-center gap-1.5',
          className,
        )}
        {...props}
      >
        {variant === 'seg' && <SegmentedIndicator indicatorRef={indicator} />}
        {children}
      </div>
    </SegmentedContext>
  )
}

/** The ink fill behind the chosen item of a boxed chooser; it slides to the next one (placed by `useSlidingIndicator`). */
export function SegmentedIndicator({ indicatorRef, className }: { indicatorRef: RefObject<HTMLSpanElement | null>; className?: string }) {
  return (
    <span
      ref={indicatorRef}
      aria-hidden
      data-slot="segmented-indicator"
      className={cn('pointer-events-none absolute top-0 left-0 rounded-sm bg-selected opacity-0 transition-[transform,width,height,opacity] duration-(--motion-base) ease-(--motion-ease) not-data-ready:transition-none', className)}
    />
  )
}

interface SegmentedItemProps extends Omit<ComponentProps<'button'>, 'children'> {
  pressed: boolean
  /** Optional count shown after the label (tabular). */
  count?: number
  /** Keep room for two digits under the count, so a count that arrives late or changes does not move the items after it. */
  reserveCount?: boolean
  children?: ReactNode
}

const ITEM_CLASS: Record<SegmentedVariant, string> = {
  // The ::after grows the 26px hit area to 32px without changing the look (U16).
  seg: 'relative h-[26px] rounded-sm after:absolute after:inset-x-0 after:-inset-y-[3px] after:content-[""] border-0 px-[9px] text-[12.5px] [&_svg]:size-[15px] z-[1] aria-pressed:bg-transparent aria-pressed:text-on-selected aria-pressed:hover:bg-transparent',
  pills:
    'h-8 rounded-full border-fine border-line px-[13px] text-[13px] [&_svg]:size-3.5 aria-pressed:border-selected-border aria-pressed:bg-selected aria-pressed:text-on-selected',
}

function SegmentedItem({ className, pressed, count, reserveCount = false, children, type = 'button', ...props }: SegmentedItemProps) {
  const variant = useContext(SegmentedContext)
  return (
    <button
      type={type}
      aria-pressed={pressed}
      data-slot="segmented-item"
      className={cn(
        'inline-flex items-center justify-center gap-1.5 whitespace-nowrap bg-transparent font-bold text-ink transition-colors hover:bg-hover',
        'disabled:pointer-events-none disabled:opacity-50 [&_svg]:shrink-0',
        ITEM_CLASS[variant],
        className,
      )}
      {...props}
    >
      {children}
      {count !== undefined && (
        <span
          data-slot="segmented-count"
          className={cn('font-semibold tabular-nums', reserveCount && 'inline-block min-w-[2ch]', pressed ? 'text-inherit opacity-80' : 'text-ink-muted')}
        >
          {count}
        </span>
      )}
    </button>
  )
}

/** A standalone flat pill chooser (same as a `SegmentedItem` inside `variant="pills"`). */
function Pill({ className, pressed, count, reserveCount, children, type = 'button', ...props }: SegmentedItemProps) {
  return (
    <SegmentedContext value="pills">
      <SegmentedItem className={className} pressed={pressed} count={count} reserveCount={reserveCount} type={type} {...props}>
        {children}
      </SegmentedItem>
    </SegmentedContext>
  )
}

export { Segmented, SegmentedItem, Pill, type SegmentedProps, type SegmentedItemProps }
