import { Search } from 'lucide-react'
import { Input } from '@/components/ui/input'

/** The list search field. */
export function SearchBox({ query, onQuery, placeholder, title, label = 'Search sessions' }: { query: string; onQuery: (value: string) => void; placeholder: string; title?: string; label?: string }) {
  return (
    <label className="relative min-w-0 max-sm:w-full">
      <Search aria-hidden className="pointer-events-none absolute top-1/2 left-3 size-3.5 -translate-y-1/2 text-ink-muted" />
      <Input type="search" value={query} onChange={(event) => onQuery(event.target.value)} aria-label={label} placeholder={placeholder} title={title} className="h-9 w-64 pl-9 max-sm:w-full" />
    </label>
  )
}
