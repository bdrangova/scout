import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CompareVideos } from "./CompareVideos";

const SIDES = { mode: undefined, base: undefined, branch: undefined };
const before = { kind: "video" as const, path: "run:b.mp4" };
const after = { kind: "video" as const, path: "run:a.mp4" };

function videos(): HTMLVideoElement[] {
  return [...document.querySelectorAll("video")];
}

/** jsdom plays nothing: give each element a duration and a writable clock, and record play / pause. */
function prepare(durations: [number, number]) {
  const calls: string[] = [];
  videos().forEach((video, index) => {
    let time = 0;
    Object.defineProperty(video, "duration", { configurable: true, value: durations[index] });
    Object.defineProperty(video, "currentTime", { configurable: true, get: () => time, set: (value: number) => (time = value) });
    video.play = vi.fn(() => {
      calls.push(`play:${index}`);
      fireEvent.play(video);
      return Promise.resolve();
    });
    video.pause = vi.fn(() => {
      calls.push(`pause:${index}`);
      fireEvent.pause(video);
    });
    fireEvent.loadedMetadata(video);
  });
  return calls;
}

describe("CompareVideos", () => {
  beforeEach(() => {
    render(<CompareVideos sessionId="s" before={before} after={after} sides={SIDES} />);
  });
  afterEach(() => vi.restoreAllMocks());

  it("plays and pauses both videos with one button", () => {
    const calls = prepare([4, 3]);
    fireEvent.click(screen.getByRole("button", { name: "Play both" }));
    expect(calls).toEqual(["play:0", "play:1"]);
    fireEvent.click(screen.getByRole("button", { name: "Pause both" }));
    expect(calls.slice(2)).toEqual(["pause:0", "pause:1"]);
    expect(screen.getByLabelText("Time")).toHaveTextContent("0:00 / 0:04");
  });

  it("seeks both with the scrubber, clamping the shorter one to its own end", () => {
    prepare([4, 3]);
    fireEvent.change(screen.getByRole("slider", { name: "Seek both videos" }), { target: { value: "3.5" } });
    const [first, second] = videos();
    expect(first?.currentTime).toBe(3.5);
    expect(second?.currentTime).toBe(3);
  });

  it("pulls the shorter video back in line when it drifts from the longer one and stops it at its end", () => {
    prepare([4, 3]);
    const [first, second] = videos();
    if (!first || !second) throw new Error("no videos");
    first.currentTime = 2;
    second.currentTime = 0.5;
    fireEvent.timeUpdate(first);
    expect(second.currentTime).toBe(2);
    first.currentTime = 3.6;
    fireEvent.timeUpdate(first);
    expect(second.currentTime).toBe(3);
    expect(second.pause).toHaveBeenCalled();
  });
});
