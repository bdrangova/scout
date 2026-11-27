import { Pause, Play } from "lucide-react";
import { useRef, useState, type SyntheticEvent } from "react";
import { Button } from "@/components/ui/button";
import { formatDuration } from "@/lib/format";
import { runFileUrl } from "@/lib/paths";
import type { Side, SideMedia } from "./media-items";
import { SideLabel, type RunSides } from "./SideLabel";

export interface CompareVideosProps {
  sessionId: string;
  before: SideMedia;
  after: SideMedia;
  sides: RunSides;
}

/** A drift beyond this many seconds pulls the shorter video back in line with the longer one. */
const DRIFT_SEC = 0.3;

/**
 * Two players side by side behind one play / pause button and one scrubber. The longer video is the clock; the shorter one
 * follows until it ends and then waits on its last frame. A seek is clamped per video.
 */
export function CompareVideos({ sessionId, before, after, sides }: CompareVideosProps) {
  const beforeRef = useRef<HTMLVideoElement>(null);
  const afterRef = useRef<HTMLVideoElement>(null);
  const refOf = (side: Side) => (side === "before" ? beforeRef : afterRef);
  const [durations, setDurations] = useState<Record<Side, number>>({ before: 0, after: 0 });
  const [time, setTime] = useState(0);
  const [playing, setPlaying] = useState(false);
  const total = Math.max(durations.before, durations.after);
  const clock: Side = durations.after > durations.before ? "after" : "before";
  const sideOf = (other: Side): Side => (other === "before" ? "after" : "before");

  function onMetadata(side: Side, event: SyntheticEvent<HTMLVideoElement>) {
    const { duration } = event.currentTarget;
    setDurations((current) => ({ ...current, [side]: Number.isFinite(duration) ? duration : 0 }));
  }

  function onTimeUpdate(side: Side, event: SyntheticEvent<HTMLVideoElement>) {
    if (side !== clock) return;
    const seconds = event.currentTarget.currentTime;
    setTime(seconds);
    const follower = refOf(sideOf(side)).current;
    if (!follower) return;
    const limit = Number.isFinite(follower.duration) ? follower.duration : seconds;
    const expected = Math.min(seconds, limit);
    if (Math.abs(follower.currentTime - expected) > DRIFT_SEC) follower.currentTime = expected;
    if (seconds >= limit) follower.pause();
  }

  function seek(seconds: number) {
    setTime(seconds);
    for (const side of ["before", "after"] as const) {
      const video = refOf(side).current;
      if (!video) continue;
      const limit = Number.isFinite(video.duration) ? video.duration : seconds;
      video.currentTime = Math.min(seconds, limit);
    }
  }

  function toggle() {
    const videos = [beforeRef.current, afterRef.current];
    if (playing) {
      videos.forEach((video) => video?.pause());
      return;
    }
    if (total > 0 && time >= total - 0.05) seek(0);
    for (const video of videos) {
      if (video && (!Number.isFinite(video.duration) || video.currentTime < video.duration)) void video.play();
    }
  }

  return (
    <div data-compare="video" className="flex min-h-0 flex-1 flex-col gap-2">
      <div className="grid min-h-0 flex-1 grid-cols-2 gap-3">
        {([before, after] as const).map((media, index) => {
          const side: Side = index === 0 ? "before" : "after";
          return (
            <div key={side} data-side={side} className="flex min-h-0 min-w-0 flex-col gap-1.5">
              <SideLabel side={side} sides={sides} />
              <div className="relative min-h-0 flex-1 overflow-hidden rounded-xl border-fine border-line bg-sunken">
                <video
                  ref={refOf(side)}
                  src={runFileUrl(sessionId, media.path)}
                  aria-label={media.caption ?? `${side === "before" ? "Before" : "After"} video`}
                  muted
                  playsInline
                  preload="metadata"
                  onLoadedMetadata={(event) => onMetadata(side, event)}
                  onTimeUpdate={(event) => onTimeUpdate(side, event)}
                  onPlay={() => side === clock && setPlaying(true)}
                  onPause={() => side === clock && setPlaying(false)}
                  onEnded={() => side === clock && setPlaying(false)}
                  className="absolute inset-0 size-full object-contain"
                />
              </div>
            </div>
          );
        })}
      </div>
      <div data-slot="compare-video-controls" className="flex shrink-0 items-center gap-3 rounded-xl border-fine border-line bg-surface px-2 py-1.5">
        <Button size="icon-sm" aria-label={playing ? "Pause both" : "Play both"} onClick={toggle}>
          {playing ? <Pause aria-hidden /> : <Play aria-hidden />}
        </Button>
        <input
          type="range"
          aria-label="Seek both videos"
          min={0}
          max={total || 1}
          step={0.01}
          value={Math.min(time, total || 1)}
          onChange={(event) => seek(Number(event.target.value))}
          className="h-1.5 min-w-0 flex-1 cursor-pointer accent-[var(--yellow)]"
        />
        <span className="font-mono text-xs font-medium text-ink-muted tabular-nums" aria-label="Time">
          {formatDuration(time)} / {formatDuration(total)}
        </span>
      </div>
    </div>
  );
}
