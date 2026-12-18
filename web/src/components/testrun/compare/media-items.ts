import type { Capture, Scenario, Step } from "@scout/shared";
import { evidenceEntries, type EvidenceEntry } from "../scenario-evidence";

export type Side = "before" | "after";

/** One side of a step's pair, ready to render: the file and what it is. */
export interface SideMedia {
  kind: "image" | "video";
  path: string;
  /** The screenshot without its verdict marks, when `path` is the marked copy. */
  clean?: string;
  caption?: string;
}

/** A step with a before and/or an after capture: one stop of the Review's Full view. */
export interface PairItem {
  type: "pair";
  /** Zero-based position in the scenario's steps. */
  stepIndex: number;
  step: Step;
  /** `video` only when both sides have a video; otherwise each side shows its screenshot. */
  kind: "image" | "video";
  before: SideMedia | null;
  after: SideMedia | null;
}

export interface EntryItem {
  type: "entry";
  entry: EvidenceEntry;
}

/** What the Full view can show: a step's pair, then each flat evidence entry. */
export type MediaItem = PairItem | EntryItem;

function sideMedia(capture: Capture | undefined, kind: "image" | "video"): SideMedia | null {
  if (capture === undefined) return null;
  const path = kind === "video" ? capture.video : (capture.image ?? capture.video);
  if (path === undefined) return null;
  const isVideo = kind === "video" || (capture.image === undefined && capture.video !== undefined);
  const clean = !isVideo && capture.image !== undefined ? capture.cleanImage : undefined;
  return { kind: isVideo ? "video" : "image", path, ...(clean !== undefined ? { clean } : {}), ...(capture.caption !== undefined ? { caption: capture.caption } : {}) };
}

function pairOf(step: Step, stepIndex: number): PairItem | null {
  const bothVideo = step.before?.video !== undefined && step.after?.video !== undefined;
  const kind = bothVideo ? "video" : "image";
  const before = sideMedia(step.before, kind);
  const after = sideMedia(step.after, kind);
  if (before === null && after === null) return null;
  return { type: "pair", stepIndex, step, kind, before, after };
}

/** The scenario's before / after pairs in step order, then its flat evidence (videos, screenshots, data files). */
export function mediaItems(scenario: Pick<Scenario, "steps" | "evidence">): MediaItem[] {
  const pairs = (scenario.steps ?? []).flatMap((step, index): PairItem[] => {
    const pair = pairOf(step, index);
    return pair === null ? [] : [pair];
  });
  return [...pairs, ...evidenceEntries(scenario.evidence).map((entry): EntryItem => ({ type: "entry", entry }))];
}

/** Wipe and Blink need two screenshots to lay over each other. */
export function canOverlay(item: MediaItem | undefined): item is PairItem {
  return item?.type === "pair" && item.kind === "image" && item.before?.kind === "image" && item.after?.kind === "image";
}

export function stepTitle(item: PairItem): string {
  const { step, stepIndex } = item;
  return step.label ?? step.action ?? `Step ${stepIndex + 1}`;
}

/** `pass` / `fail` from a step's free-text result, or null for anything else. */
export function stepResultOf(step: Step): "pass" | "fail" | null {
  const text = step.result?.trim().toLowerCase();
  return text === "pass" || text === "fail" ? text : null;
}

/** The file to show for a side: its clean copy while the marks are hidden. */
export function shownPath(media: SideMedia, markingsShown: boolean): string {
  return !markingsShown && media.clean !== undefined ? media.clean : media.path;
}
