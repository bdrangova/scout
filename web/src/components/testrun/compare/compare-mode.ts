import { useCallback, useState } from "react";

/** How a before / after image pair is laid out: two panes, a draggable divider over one stack, or one image that flips. */
export type CompareMode = "side" | "wipe" | "blink";

export const COMPARE_MODES: readonly CompareMode[] = ["side", "wipe", "blink"];
export const COMPARE_LABEL: Record<CompareMode, string> = { side: "Side by side", wipe: "Wipe", blink: "Blink" };
/** The digit key of each mode. */
export const COMPARE_KEY: Record<CompareMode, string> = { side: "1", wipe: "2", blink: "3" };

export const COMPARE_STORAGE_KEY = "scout:compare-mode";

function stored(): CompareMode {
  try {
    const value = window.localStorage.getItem(COMPARE_STORAGE_KEY);
    return COMPARE_MODES.find((mode) => mode === value) ?? "side";
  } catch {
    return "side";
  }
}

/** The compare mode, side by side until the reviewer picks another; remembered across reloads. */
export function useCompareMode(): [CompareMode, (mode: CompareMode) => void] {
  const [mode, setMode] = useState<CompareMode>(stored);
  const choose = useCallback((next: CompareMode) => {
    setMode(next);
    try {
      window.localStorage.setItem(COMPARE_STORAGE_KEY, next);
    } catch {
      // Storage unavailable: the choice lasts for this page only.
    }
  }, []);
  return [mode, choose];
}
