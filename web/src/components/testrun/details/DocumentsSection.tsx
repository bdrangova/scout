import type { Panel } from '@scout/shared'
import { PanelView } from '../panels/registry'

/** The other panels the index lists, as the publish skills chose them (a panel this version cannot draw shows its placeholder). */
export function DocumentsSection({ panels }: { panels: readonly Panel[] }) {
  return (
    <div className="flex flex-col gap-4">
      {panels.map((panel, index) => (
        <PanelView key={index} panel={panel} />
      ))}
    </div>
  )
}
