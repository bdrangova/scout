import { describe, expect, it } from "vitest";
import { canOverlay, mediaItems, stepResultOf, stepTitle } from "./media-items";

const evidence = { videos: [], screenshots: [{ path: "run:flat.png" }], data: [] };

describe("mediaItems", () => {
  it("lists the pairs in step order, then the flat evidence", () => {
    const items = mediaItems({
      steps: [
        { label: "plain" },
        { label: "both", before: { image: "run:b.png" }, after: { image: "run:a.png" } },
        { label: "new", after: { image: "run:n.png", caption: "added" } },
      ],
      evidence,
    });
    expect(items.map((item) => (item.type === "pair" ? `pair:${item.stepIndex}` : `entry:${item.entry.ref.path}`))).toEqual(["pair:1", "pair:2", "entry:run:flat.png"]);
    const second = items[1];
    expect(second?.type === "pair" && second.before).toBeNull();
    expect(second?.type === "pair" && second.after).toEqual({ kind: "image", path: "run:n.png", caption: "added" });
  });

  it("is a video pair only when both sides have a video, otherwise each side shows its screenshot", () => {
    const [both, mixed] = mediaItems({
      steps: [
        { before: { video: "run:b.mp4", image: "run:b.png" }, after: { video: "run:a.mp4" } },
        { before: { video: "run:b.mp4", image: "run:b.png" }, after: { image: "run:a.png" } },
      ],
      evidence: { videos: [], screenshots: [], data: [] },
    });
    expect(both).toMatchObject({ kind: "video", before: { kind: "video", path: "run:b.mp4" }, after: { kind: "video", path: "run:a.mp4" } });
    expect(mixed).toMatchObject({ kind: "image", before: { kind: "image", path: "run:b.png" }, after: { kind: "image", path: "run:a.png" } });
  });

  it("skips a step whose captures name no file, and a scenario without steps has only its evidence", () => {
    expect(mediaItems({ steps: [{ before: { caption: "nothing" } }], evidence: { videos: [], screenshots: [], data: [] } })).toEqual([]);
    expect(mediaItems({ evidence })).toHaveLength(1);
  });
});

describe("canOverlay", () => {
  it("needs two screenshots", () => {
    const [pair, single, video] = mediaItems({
      steps: [
        { before: { image: "run:b.png" }, after: { image: "run:a.png" } },
        { after: { image: "run:a.png" } },
        { before: { video: "run:b.mp4" }, after: { video: "run:a.mp4" } },
      ],
      evidence,
    });
    expect([canOverlay(pair), canOverlay(single), canOverlay(video), canOverlay(undefined)]).toEqual([true, false, false, false]);
  });
});

describe("step text", () => {
  it("reads pass and fail from the free-text result, and names a step by label, action or number", () => {
    expect(stepResultOf({ result: " PASS " })).toBe("pass");
    expect(stepResultOf({ result: "fail" })).toBe("fail");
    expect(stepResultOf({ result: "blocked" })).toBeNull();
    expect(stepResultOf({})).toBeNull();
    const [a, b, c] = mediaItems({
      steps: [{ label: "L", after: { image: "run:1.png" } }, { action: "A", after: { image: "run:2.png" } }, { after: { image: "run:3.png" } }],
      evidence: { videos: [], screenshots: [], data: [] },
    });
    expect([a, b, c].map((item) => (item?.type === "pair" ? stepTitle(item) : ""))).toEqual(["L", "A", "Step 3"]);
  });
});
