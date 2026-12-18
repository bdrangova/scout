import type { CommentWithStatus } from "@scout/shared";
import { ExternalLink } from "lucide-react";
import { IconLink } from "@/components/common/IconLink";
import { ImageViewer } from "@/components/evidence/ImageViewer";
import { runFileUrl } from "@/lib/paths";
import { DataJsonView } from "../DataJsonView";
import { RunVideo, type Chapter } from "../RunVideo";
import type { EvidenceEntry } from "../scenario-evidence";

export interface ScenarioMediaProps {
  sessionId: string;
  entry: EvidenceEntry;
  /** Seek buttons under a video (the screenshots that carry `atSec`). */
  chapters: readonly Chapter[];
  /** The scenario's timestamped comments: markers on a video's timeline. */
  timedComments: CommentWithStatus[];
  /** "Comment at 0:42" on a video. */
  onCommentAt: (seconds: number) => void;
}

/**
 * One evidence item of the scenario using the whole area its parent gives: the zoomable image (with "Open original" as a small control on it), the
 * video player, or the data file. No frame around it: the page is the card.
 */
export function ScenarioMedia({ sessionId, entry, chapters, timedComments, onCommentAt }: ScenarioMediaProps) {
  const { ref, kind } = entry;
  const src = runFileUrl(sessionId, ref.path);
  return (
    <div data-evidence={kind} className="relative flex min-h-0 flex-1 flex-col">
      {kind === "image" && (
        <>
          <ImageViewer src={src} alt={ref.caption ?? ref.path} {...(ref.clean ? { cleanSrc: runFileUrl(sessionId, ref.clean) } : {})} />
          <IconLink label="Open original" href={src} className="absolute top-2.5 left-2.5 z-10 size-8 rounded-md shadow-icon hover:bg-yellow hover:text-on-yellow">
            <ExternalLink aria-hidden className="size-3.5" />
          </IconLink>
        </>
      )}
      {kind === "video" && (
        <RunVideo sessionId={sessionId} path={ref.path} chapters={chapters} comments={timedComments} onCommentAt={onCommentAt} className="min-h-0 flex-1" />
      )}
      {kind === "data" && <DataJsonView sessionId={sessionId} path={ref.path} fill />}
    </div>
  );
}
