import { LoaderCircle, RefreshCw } from 'lucide-react'
import type { ReactNode } from 'react'
import { Button } from '@/components/ui/button'
import { Notice } from '@/components/ui/notice'
import { Panel } from '@/components/ui/panel'
import type { SessionKind } from '@/lib/paths'

/** A dashed, flat panel line inside the list: "No sessions match this filter." and the like. */
export function ListNote({ children }: { children: ReactNode }) {
  return (
    <li className="col-span-full">
      <Panel className="items-center border-dashed px-5 py-8 text-center text-[13px] font-medium text-ink-muted">
        {children}
      </Panel>
    </li>
  )
}

/** Pulse-free placeholder rows the size of a list row, so a list that arrives late fills a space that was already there. */
function SkeletonRows({ rows }: { rows: number }) {
  return (
    <ul aria-hidden className="m-0 mt-1 flex list-none flex-col gap-3 p-0">
      {Array.from({ length: rows }, (_, index) => (
        <li key={index} className="h-[70px] rounded-2xl border-fine border-line bg-surface/60" />
      ))}
    </ul>
  )
}

export function LoadingState({ archived = false, kind = 'code-review', label, rows = 0 }: { archived?: boolean; kind?: SessionKind; label?: string; rows?: number }) {
  return (
    <div aria-busy="true">
      <p className="m-0 flex items-center gap-2 text-[13px] font-medium text-ink-muted">
        <LoaderCircle className="size-4 animate-spin motion-reduce:animate-none" aria-hidden />
        {label ?? (archived ? 'Loading archived sessions…' : kind === 'test-run' ? 'Loading test runs…' : 'Loading sessions…')}
      </p>
      {rows > 0 && <SkeletonRows rows={rows} />}
    </div>
  )
}

interface ErrorStateProps {
  message: string
  onRetry: () => void
}

export function ErrorState({ message, onRetry }: ErrorStateProps) {
  return (
    <div className="flex flex-wrap items-center gap-3">
      <Notice tone="err">{message}</Notice>
      <Button size="sm" onClick={onRetry}>
        <RefreshCw />
        Retry
      </Button>
    </div>
  )
}
