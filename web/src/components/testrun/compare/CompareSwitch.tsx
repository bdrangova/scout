import { ChevronsLeftRight, Columns2, Eye, type LucideIcon } from "lucide-react";
import { Segmented, SegmentedItem } from "@/components/ui/segmented";
import { COMPARE_KEY, COMPARE_LABEL, COMPARE_MODES, type CompareMode } from "./compare-mode";

const ICONS: Record<CompareMode, LucideIcon> = { side: Columns2, wipe: ChevronsLeftRight, blink: Eye };

export interface CompareSwitchProps {
  /** The mode on show: Side by side whenever `overlay` is off. */
  mode: CompareMode;
  onChange: (mode: CompareMode) => void;
  /** Wipe and Blink need two screenshots; off for a video pair or a one-sided step. */
  overlay: boolean;
}

/** Side by side | Wipe | Blink, in the toolbar row of a step with a before / after pair (`1` / `2` / `3`). */
export function CompareSwitch({ mode, onChange, overlay }: CompareSwitchProps) {
  return (
    <Segmented aria-label="Compare mode" data-slot="compare-switch">
      {COMPARE_MODES.map((candidate) => {
        const Icon = ICONS[candidate];
        const available = candidate === "side" || overlay;
        return (
          <SegmentedItem
            key={candidate}
            pressed={candidate === mode}
            disabled={!available}
            title={`${COMPARE_LABEL[candidate]} (${COMPARE_KEY[candidate]})${available ? "" : ": screenshots with both sides only"}`}
            onClick={() => onChange(candidate)}
          >
            <Icon aria-hidden />
            <span className="@max-[1100px]:sr-only">{COMPARE_LABEL[candidate]}</span>
          </SegmentedItem>
        );
      })}
    </Segmented>
  );
}
