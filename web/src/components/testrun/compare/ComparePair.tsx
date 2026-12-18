import { ExternalLink } from "lucide-react";
import { IconLink } from "@/components/common/IconLink";
import { ImageViewer } from "@/components/evidence/ImageViewer";
import { MarkingsToggle } from "@/components/evidence/MarkingsToggle";
import { Tag } from "@/components/ui/tag";
import { runFileUrl } from "@/lib/paths";
import type { CompareMode } from "./compare-mode";
import { Blink, SideBySide, Wipe } from "./CompareImages";
import { CompareVideos } from "./CompareVideos";
import type { PairItem, Side, SideMedia } from "./media-items";
import { SideLabel, type RunSides } from "./SideLabel";

export interface ComparePairProps {
  sessionId: string;
  item: PairItem;
  /** The reviewer's pick; Wipe and Blink only apply to a screenshot pair, anything else is side by side. */
  mode: CompareMode;
  sides: RunSides;
}

/** A step captured on one side only: that side alone at full size (zoomable like any screenshot), with a chip saying why there is no partner. */
function OneSided({ sessionId, media, side, sides }: { sessionId: string; media: SideMedia; side: Side; sides: RunSides }) {
  const src = runFileUrl(sessionId, media.path);
  return (
    <div data-compare="single" data-side={side} className="flex min-h-0 flex-1 flex-col gap-1.5">
      <div className="flex items-center gap-2">
        <SideLabel side={side} sides={{ ...sides, mode: undefined }} />
        <Tag size="sm" tone="info" data-slot="compare-chip">
          {side === "after" ? "New on branch" : "Before only"}
        </Tag>
      </div>
      <div className="relative flex min-h-0 flex-1 flex-col">
        {media.kind === "image" ? (
          <>
            <ImageViewer src={src} alt={media.caption ?? media.path} {...(media.clean ? { cleanSrc: runFileUrl(sessionId, media.clean) } : {})} />
            <IconLink label="Open original" href={src} className="absolute top-2.5 left-2.5 z-10 size-8 rounded-md shadow-icon hover:bg-yellow hover:text-on-yellow">
              <ExternalLink aria-hidden className="size-3.5" />
            </IconLink>
          </>
        ) : (
          <video src={src} controls muted playsInline preload="metadata" aria-label={media.caption ?? `${side} video`} className="min-h-0 flex-1 rounded-xl border-fine border-line bg-sunken object-contain" />
        )}
      </div>
    </div>
  );
}

/** One step's before / after: side by side, wipe or blink for screenshots, two synced players for videos, the lone side when only one exists. */
export function ComparePair({ sessionId, item, mode, sides }: ComparePairProps) {
  const { before, after } = item;
  if (before !== null && after !== null) {
    if (item.kind === "video" && before.kind === "video" && after.kind === "video") return <CompareVideos sessionId={sessionId} before={before} after={after} sides={sides} />;
    const overlay = before.kind === "image" && after.kind === "image";
    const view =
      overlay && mode === "wipe" ? <Wipe sessionId={sessionId} before={before} after={after} sides={sides} />
      : overlay && mode === "blink" ? <Blink sessionId={sessionId} before={before} after={after} sides={sides} />
      : <SideBySide sessionId={sessionId} before={before} after={after} sides={sides} />;
    if (before.clean === undefined && after.clean === undefined) return view;
    return (
      <div className="relative flex min-h-0 flex-1 flex-col">
        <MarkingsToggle className="absolute top-0 right-0 z-20 h-7" />
        {view}
      </div>
    );
  }
  const side: Side = after !== null ? "after" : "before";
  const media = after ?? before;
  return media === null ? null : <OneSided sessionId={sessionId} media={media} side={side} sides={sides} />;
}
