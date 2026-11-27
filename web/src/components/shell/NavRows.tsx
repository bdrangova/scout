import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

export const NOTE = 'm-0 px-2 py-1 text-xs font-medium text-ink-muted'

/** One line of a nested list: `title` (truncated, with an optional leading dot) over a muted `subtitle`; `current` is the open page's row. */
export function RowBody({ lead, title, subtitle }: { lead?: ReactNode; title: string; subtitle: string }) {
  return (
    <>
      <span className="flex min-w-0 items-center gap-1.5">
        {lead}
        <span className="truncate text-[12.5px] font-bold">{title}</span>
      </span>
      <span className={cn('truncate text-[11px] font-medium text-ink-muted', lead && 'pl-3.5')}>{subtitle}</span>
    </>
  )
}

export const ROW_CLASS =
  'flex w-full min-w-0 cursor-pointer flex-col gap-px rounded-lg border-0 bg-transparent px-2.5 py-1.5 text-left text-ink no-underline outline-none hover:bg-hover focus-visible:outline-2 focus-visible:outline-focus focus-visible:-outline-offset-2'

export const CURRENT_ROW = 'bg-selected text-on-selected hover:bg-selected [&_*]:text-inherit'

/** The "View more" button under a nested list: five more per click. */
export function ViewMore({ onClick }: { onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="mx-1 cursor-pointer self-start rounded-md border-0 bg-transparent px-1.5 py-1 text-xs font-bold text-ink-muted outline-none hover:bg-hover hover:text-ink focus-visible:outline-2 focus-visible:outline-focus"
    >
      View more
    </button>
  )
}

/** How many rows a nested list adds at a time. */
export const PAGE = 5
