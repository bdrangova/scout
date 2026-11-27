import type { TestRunMode } from "@scout/shared";
import type { Side } from "./media-items";

/** The words each side carries: "Before: reproduces" in a fix run, "Before: old" in a change run, plain "Before" / "After" otherwise. */
export function sideLabel(side: Side, mode: TestRunMode | undefined): string {
  if (mode === "fix") return side === "before" ? "Before: reproduces" : "After: fixed";
  if (mode === "change") return side === "before" ? "Before: old" : "After: new";
  return side === "before" ? "Before" : "After";
}

export const MODE_LABEL: Record<TestRunMode, string> = { fix: "Fix", change: "Change", feature: "Feature", test: "Test" };
