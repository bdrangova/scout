import { ExternalLink } from "lucide-react";
import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { IconLink } from "@/components/common/IconLink";
import { Button } from "@/components/ui/button";
import { Kbd } from "@/components/ui/kbd";
import { isTypingTarget } from "@/lib/keyboard";
import { runFileUrl } from "@/lib/paths";
import { cn } from "@/lib/utils";
import { useMarkingsShown } from "@/lib/view-prefs";
import { shownPath, type Side, type SideMedia } from "./media-items";
import { SideLabel, type RunSides } from "./SideLabel";

/** The checkered paper of the image viewer; the screenshot is contained inside it, never cropped. */
const FRAME =
  "relative min-h-0 flex-1 overflow-hidden rounded-xl border-fine border-line bg-[repeating-conic-gradient(var(--sunken)_0_25%,var(--paper)_0_50%)] bg-[length:16px_16px]";

export interface CompareImagesProps {
  sessionId: string;
  before: SideMedia;
  after: SideMedia;
  sides: RunSides;
}

function Shot({ sessionId, media, side, className, style }: { sessionId: string; media: SideMedia; side: Side; className?: string; style?: React.CSSProperties }) {
  const [markings] = useMarkingsShown();
  return (
    <img
      src={runFileUrl(sessionId, shownPath(media, markings))}
      alt={media.caption ?? `${side === "before" ? "Before" : "After"}: ${media.path}`}
      draggable={false}
      style={style}
      className={cn("absolute inset-0 size-full select-none object-contain", className)}
    />
  );
}

function OpenOriginal({ sessionId, media, side }: { sessionId: string; media: SideMedia; side: Side }) {
  const [markings] = useMarkingsShown();
  const href = runFileUrl(sessionId, shownPath(media, markings));
  return (
    <IconLink label={`Open original ${side}`} href={href} onClick={(event) => event.stopPropagation()} onPointerDown={(event) => event.stopPropagation()} className="absolute top-2.5 left-2.5 z-10 size-8 rounded-md shadow-icon hover:bg-yellow hover:text-on-yellow">
      <ExternalLink aria-hidden className="size-3.5" />
    </IconLink>
  );
}

/** Two panes, before on the left, each with its label above. */
export function SideBySide({ sessionId, before, after, sides }: CompareImagesProps) {
  return (
    <div data-compare="side" className="grid min-h-0 flex-1 grid-cols-2 gap-3">
      {([before, after] as const).map((media, index) => {
        const side: Side = index === 0 ? "before" : "after";
        return (
          <div key={side} data-side={side} className="flex min-h-0 min-w-0 flex-col gap-1.5">
            <SideLabel side={side} sides={sides} />
            <div className={FRAME}>
              {media.kind === "video" ? (
                <video src={runFileUrl(sessionId, media.path)} controls muted playsInline preload="metadata" aria-label={media.caption ?? `${side} video`} className="absolute inset-0 size-full object-contain" />
              ) : (
                <>
                  <Shot sessionId={sessionId} media={media} side={side} />
                  <OpenOriginal sessionId={sessionId} media={media} side={side} />
                </>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}

const WIPE_STEP = 5;

/** One stack: the "after" under, the "before" over it up to a divider the reviewer drags (or moves with the arrow keys). */
export function Wipe({ sessionId, before, after, sides }: CompareImagesProps) {
  const [position, setPosition] = useState(50);
  const frameRef = useRef<HTMLDivElement>(null);
  const dragging = useRef(false);

  function moveTo(clientX: number) {
    const rect = frameRef.current?.getBoundingClientRect();
    if (!rect || rect.width === 0) return;
    setPosition(Math.min(100, Math.max(0, ((clientX - rect.left) / rect.width) * 100)));
  }

  function onPointerDown(event: PointerEvent<HTMLDivElement>) {
    dragging.current = true;
    event.currentTarget.setPointerCapture(event.pointerId);
    moveTo(event.clientX);
  }

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const delta = event.key === "ArrowLeft" ? -WIPE_STEP : event.key === "ArrowRight" ? WIPE_STEP : 0;
    if (delta === 0) return;
    // The arrows belong to the divider while it has focus, not to the evidence stepper.
    event.preventDefault();
    event.stopPropagation();
    setPosition((value) => Math.min(100, Math.max(0, value + delta)));
  }

  return (
    <div data-compare="wipe" className="flex min-h-0 flex-1 flex-col gap-1.5">
      <div className="flex items-center justify-between gap-3">
        <SideLabel side="before" sides={sides} />
        <SideLabel side="after" sides={sides} />
      </div>
      <div
        ref={frameRef}
        className={cn(FRAME, "cursor-ew-resize touch-none")}
        onPointerDown={onPointerDown}
        onPointerMove={(event) => dragging.current && moveTo(event.clientX)}
        onPointerUp={() => (dragging.current = false)}
        onPointerCancel={() => (dragging.current = false)}
      >
        <Shot sessionId={sessionId} media={after} side="after" />
        <Shot sessionId={sessionId} media={before} side="before" style={{ clipPath: `inset(0 ${100 - position}% 0 0)` }} />
        <div
          role="slider"
          tabIndex={0}
          aria-label="Wipe position"
          aria-orientation="horizontal"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(position)}
          aria-valuetext={`${Math.round(position)}% before`}
          data-slot="wipe-handle"
          onKeyDown={onKeyDown}
          className="absolute inset-y-0 z-10 -ml-3 flex w-6 justify-center focus-visible:outline-[3px] focus-visible:outline-focus"
          style={{ left: `${position}%` }}
        >
          <span aria-hidden className="w-0.5 bg-ink shadow-[0_0_0_1.5px_var(--paper)]" />
          <span aria-hidden className="absolute top-1/2 h-9 w-3.5 -translate-y-1/2 rounded-sm border-fine border-line bg-surface shadow-icon" />
        </div>
        <OpenOriginal sessionId={sessionId} media={after} side="after" />
      </div>
    </div>
  );
}

/** One image at a time: click it, press `B` or use the two buttons to flip between before and after. */
export function Blink({ sessionId, before, after, sides }: CompareImagesProps) {
  const [side, setSide] = useState<Side>("before");

  // `B` is the sidebar's key everywhere else; here it flips the image, so this listener goes first.
  useEffect(() => {
    function onKeyDown(event: globalThis.KeyboardEvent) {
      if ((event.key !== "b" && event.key !== "B") || event.metaKey || event.ctrlKey || event.altKey || event.defaultPrevented) return;
      if (isTypingTarget(event.target, event.composedPath())) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      setSide((current) => (current === "before" ? "after" : "before"));
    }
    window.addEventListener("keydown", onKeyDown, true);
    return () => window.removeEventListener("keydown", onKeyDown, true);
  }, []);

  const shown = side === "before" ? before : after;
  return (
    <div data-compare="blink" data-showing={side} className="flex min-h-0 flex-1 flex-col gap-1.5">
      <div className="flex items-center gap-3">
        <div role="group" aria-label="Showing" className="inline-flex items-center gap-2">
          {(["before", "after"] as const).map((candidate) => (
            <Button key={candidate} size="sm" variant="ghost" aria-pressed={side === candidate} onClick={() => setSide(candidate)} className={cn("h-auto p-0 hover:bg-transparent", side !== candidate && "opacity-50")}>
              <SideLabel side={candidate} sides={sides} />
            </Button>
          ))}
        </div>
        <span className="ml-auto inline-flex items-center gap-1.5 text-xs font-semibold text-ink-muted">
          Flip <Kbd>B</Kbd>
        </span>
      </div>
      <div className={cn(FRAME, "cursor-pointer")} onClick={() => setSide((current) => (current === "before" ? "after" : "before"))}>
        <Shot sessionId={sessionId} media={shown} side={side} />
        <OpenOriginal sessionId={sessionId} media={shown} side={side} />
      </div>
    </div>
  );
}
