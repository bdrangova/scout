import type { BlueprintDiagram, BlueprintPackage } from '@scout/shared'
import { ChevronRight, Maximize, Minus, Plus, Sparkles, SquareCheck } from 'lucide-react'
import { createPortal } from 'react-dom'
import { Button } from '@/components/ui/button'
import { Pill } from '@/components/ui/segmented'
import { BlueprintLegend, type BlueprintLegendProps } from './BlueprintLegend'
import { packageDiagramId } from './blueprint-nav'

/** The root is titled by its own name in a grouping ("By feature"); the folders' root has none. */
function rootTitle(root: BlueprintPackage): string {
  return root.name === '' ? 'Whole change' : root.name
}

export interface DiagramPathProps {
  diagram: BlueprintDiagram
  /** The packages from the root to the diagram's package (an around-diagram's file folder). */
  chain: readonly BlueprintPackage[]
  boxes: number
  files: number
  reviewed: number
  onNavigate: (diagramId: string) => void
  /** The page toolbar's slot (null until it is mounted): the path sits in the same row as the view switch. */
  slot: HTMLElement | null
}

/** Where you are on the diagram and how much is here: the breadcrumb and the counts, in the Changes toolbar row. */
export function DiagramPath({ diagram, chain, boxes, files, reviewed, onNavigate, slot }: DiagramPathProps) {
  const around = diagram.ref.type === 'around' ? diagram.title : null
  const lastIndex = chain.length - 1
  if (slot === null) return null
  return createPortal(
    <div role="group" aria-label="Blueprint" className="flex min-w-0 flex-wrap items-center gap-x-4 gap-y-1">
      <nav aria-label="Diagram path">
        <ol className="m-0 flex min-w-0 list-none flex-wrap items-center gap-0.5 p-0 text-[13px]">
          {chain.map((pkg, index) => {
            const current = around === null && index === lastIndex
            return (
              <li key={pkg.dir} className="flex items-center gap-0.5">
                {index > 0 && <ChevronRight aria-hidden className="size-3.5 text-ink-muted" />}
                {current ? (
                  <span aria-current="page" className="px-1.5 font-bold">
                    {index === 0 ? rootTitle(pkg) : pkg.name}
                  </span>
                ) : (
                  <Button variant="ghost" size="sm" className="h-7 px-1.5" onClick={() => onNavigate(packageDiagramId(pkg))}>
                    {index === 0 ? rootTitle(pkg) : pkg.name}
                  </Button>
                )}
              </li>
            )
          })}
          {around !== null && (
            <li className="flex items-center gap-0.5">
              <ChevronRight aria-hidden className="size-3.5 text-ink-muted" />
              <span aria-current="page" className="px-1.5 font-bold">
                {around}
              </span>
            </li>
          )}
        </ol>
      </nav>
      <span className="text-[12.5px] text-ink-muted tabular-nums">
        {boxes} {boxes === 1 ? 'box' : 'boxes'} · {files} {files === 1 ? 'file' : 'files'} · {reviewed} reviewed
      </span>
    </div>,
    slot,
  )
}

export interface CanvasToolbarProps extends BlueprintLegendProps {
  /** Select mode is on. */
  selecting: boolean
  onZoomIn: () => void
  onZoomOut: () => void
  onFit: () => void
  onTidy: () => void
  onToggleSelect: () => void
}

/** The canvas controls as a compact floating toolbar in the canvas's top-right corner: zoom, fit, tidy up, select and the legend. */
export function CanvasToolbar({ selecting, onZoomIn, onZoomOut, onFit, onTidy, onToggleSelect, ...legend }: CanvasToolbarProps) {
  return (
    <div
      role="toolbar"
      aria-label="Canvas controls"
      data-slot="canvas-toolbar"
      className="absolute top-3 right-3 z-20 flex items-center gap-0.5 rounded-xl border-fine border-line bg-surface p-1"
    >
      <Button size="icon-sm" variant="ghost" aria-label="Zoom out" onClick={onZoomOut}>
        <Minus aria-hidden />
      </Button>
      <Button size="icon-sm" variant="ghost" aria-label="Zoom in" onClick={onZoomIn}>
        <Plus aria-hidden />
      </Button>
      <Button size="icon-sm" variant="ghost" aria-label="Fit to view" shortcut="0" onClick={onFit}>
        <Maximize aria-hidden />
      </Button>
      <Button size="icon-sm" variant="ghost" aria-label="Tidy up" title="Tidy up: forget the arrangement and lay the boxes out automatically" onClick={onTidy}>
        <Sparkles aria-hidden />
      </Button>
      <Pill pressed={selecting} onClick={onToggleSelect} title="Pick files to look at or approve together (V)" className="ml-0.5 h-7">
        <SquareCheck aria-hidden />
        Select
      </Pill>
      <BlueprintLegend {...legend} />
    </div>
  )
}
