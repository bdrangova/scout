import type { ReactNode } from 'react'
import { RefreshButton } from './RefreshButton'
import { SearchBox } from './SearchBox'

export interface ListPageHeaderProps {
  title: string
  /** The second row: Work's filter pills, the Inbox's "Fetched" note. Nothing while it has nothing to say. */
  start?: ReactNode
  refresh: { busy: boolean; label: string; onClick: () => void }
  search: { query: string; onQuery: (value: string) => void; label: string; placeholder: string; title: string }
}

/**
 * The head of Work and the Inbox, one structure so everything sits at the same place on both: a first row with the 26px title at the left and the refresh button and search at the right
 * (the search never moves with what the page has under it), then a second row of `start`, at least 32px tall whether it holds Work's filter pills, the Inbox's "Fetched" note or nothing yet.
 */
export function ListPageHeader({ title, start, refresh, search }: ListPageHeaderProps) {
  return (
    <div className="flex flex-col gap-3.5">
      <div className="flex min-h-9 flex-wrap items-center gap-x-3 gap-y-3">
        <h1 className="m-0 mr-auto text-[26px] leading-[1.1] font-bold tracking-[-.01em]">{title}</h1>
        <div className="flex min-w-0 flex-wrap items-center gap-3 max-sm:grid max-sm:w-full max-sm:grid-cols-[auto_1fr]">
          <RefreshButton {...refresh} />
          <SearchBox {...search} />
        </div>
      </div>
      <div className="flex min-h-8 flex-wrap items-center gap-3">{start}</div>
    </div>
  )
}
