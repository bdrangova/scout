import { StatusDot } from '@/components/ui/status-dot'
import { useRailWidth } from './useRailWidth'
import { useSidebarOpen } from './useSidebarOpen'

/**
 * What a session page shows while its detail loads: the bar and the rail drawn empty at their final size (the bar's 52px, the rail's width when it is open), with the loading line in the
 * page's place, so the frame does not pop in around the content when it arrives.
 */
export function SessionLoading({ label }: { label: string }) {
  const { desktop, open } = useSidebarOpen()
  const { width } = useRailWidth()
  return (
    <div className="flex min-h-screen flex-col" aria-busy="true">
      <div aria-hidden className="h-(--shell-h) shrink-0 border-b-fine border-line bg-hdr" />
      <div className="flex flex-1">
        {desktop && open && <div aria-hidden className="sticky top-(--shell-h) h-[calc(100dvh-var(--shell-h))] shrink-0 border-r-fine border-line bg-paper-2" style={{ width }} />}
        <main className="flex min-w-0 flex-1 items-start justify-center gap-2.5 px-6 py-24 text-sm font-semibold text-ink-muted">
          <StatusDot tone="info" pulse label="" />
          {label}
        </main>
      </div>
    </div>
  )
}
