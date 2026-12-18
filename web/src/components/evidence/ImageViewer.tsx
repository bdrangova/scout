import { Maximize, Minus, MoveHorizontal, Plus } from 'lucide-react'
import { useRef, useState, type RefObject } from 'react'
import { TransformComponent, TransformWrapper, useControls } from 'react-zoom-pan-pinch'
import { Button } from '@/components/ui/button'
import { useMarkingsShown } from '@/lib/view-prefs'
import { MarkingsToggle } from './MarkingsToggle'

export interface ImageViewerProps {
  src: string
  alt: string
  /** The same screenshot without its verdict marks: shows the Markings switch. */
  cleanSrc?: string
}

const ZOOM_BUTTON = 'size-8 rounded-md shadow-icon hover:bg-yellow hover:text-on-yellow'

function Controls({ scale, imgRef, clean }: { scale: number; imgRef: RefObject<HTMLImageElement | null>; clean: boolean }) {
  const { zoomIn, zoomOut, centerView, setTransform, fitToView, instance } = useControls()
  const fitWidth = () => {
    const wrapper = instance.wrapperComponent
    const img = imgRef.current
    if (!wrapper || !img || img.naturalWidth === 0) return
    // Full width, from the top: a long screenshot then reads by scrolling down.
    setTransform(0, 0, wrapper.clientWidth / img.naturalWidth, 200)
  }
  return (
    <>
      {clean && <MarkingsToggle className="absolute bottom-2.5 left-2.5 z-10" />}
      <div role="group" aria-label="Zoom" className="absolute top-2.5 right-2.5 z-10 flex items-center gap-1.5 rounded-xl border-fine border-line bg-surface py-[5px] pr-1.5 pl-3 shadow-raised">
        <span className="min-w-[34px] font-mono text-xs font-medium text-ink-muted tabular-nums" aria-label="Zoom level" title="Zoom level">
          {Math.round(scale * 100)}%
        </span>
        <Button size="icon-sm" className={ZOOM_BUTTON} aria-label="Zoom out" onClick={() => void zoomOut()}>
          <Minus aria-hidden className="size-3.5" />
        </Button>
        <Button size="icon-sm" className={ZOOM_BUTTON} aria-label="Zoom in" onClick={() => void zoomIn()}>
          <Plus aria-hidden className="size-3.5" />
        </Button>
        <Button size="icon-sm" className={ZOOM_BUTTON} aria-label="Fit to view" title="Fit" onClick={() => void fitToView({ mode: 'contain' })}>
          <Maximize aria-hidden className="size-3.5" />
        </Button>
        <Button size="icon-sm" className={ZOOM_BUTTON} aria-label="Fit width" title="Fit width" onClick={fitWidth}>
          <MoveHorizontal aria-hidden className="size-3.5" />
        </Button>
        <Button size="sm" className={`${ZOOM_BUTTON} w-auto px-1.5 font-mono text-[11px]`} aria-label="Actual size" title="Actual size (100%)" onClick={() => centerView(1, 200)}>
          1:1
        </Button>
      </div>
    </>
  )
}

/**
 * Screenshot viewer on checkered paper, filling the height the card gives it so it fits the viewport (U10): fits the image initially, wheel zooms,
 * drag pans, double-click resets. Fit, Fit width and Actual size are buttons. With a clean copy, Markings on/off swaps between the marked and the clean image.
 */
export function ImageViewer({ src, alt, cleanSrc }: ImageViewerProps) {
  const [scale, setScale] = useState(1)
  const [marked] = useMarkingsShown()
  const imgRef = useRef<HTMLImageElement | null>(null)
  const shown = cleanSrc !== undefined && !marked ? cleanSrc : src
  return (
    <div
      className="relative min-h-[clamp(240px,50svh,480px)] w-full flex-1 overflow-hidden min-[900px]:min-h-0 rounded-xl border-fine border-line bg-[repeating-conic-gradient(var(--sunken)_0_25%,var(--paper)_0_50%)] bg-[length:16px_16px]"
      data-testid="image-viewer"
    >
      <TransformWrapper
        fitOnInit
        centerOnInit
        minScale={0.05}
        maxScale={8}
        wheel={{ step: 0.15 }}
        doubleClick={{ mode: 'reset' }}
        onTransform={(ref) => setScale(ref.state.scale)}
      >
        <Controls scale={scale} imgRef={imgRef} clean={cleanSrc !== undefined} />
        <TransformComponent wrapperStyle={{ width: '100%', height: '100%' }} contentStyle={{ cursor: 'grab' }}>
          <img ref={imgRef} src={shown} alt={alt} draggable={false} data-markings={cleanSrc === undefined ? undefined : marked ? 'on' : 'off'} className="block max-w-none select-none" />
        </TransformComponent>
      </TransformWrapper>
    </div>
  )
}
