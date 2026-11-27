import { ChevronDown, ChevronUp } from "lucide-react";
import { Button } from "@/components/ui/button";

export interface ScenarioNavProps {
  /** Zero-based. */
  index: number;
  total: number;
  onGo: (delta: number) => void;
}

/** The toolbar's scenario stepper: `n / N` with the up and down buttons (the `↑` / `↓` keys; `J` / `K` too). */
export function ScenarioNav({ index, total, onGo }: ScenarioNavProps) {
  return (
    <span role="group" aria-label={`Scenario ${index + 1} of ${total}`} className="inline-flex items-center gap-1.5">
      <Button size="icon-sm" aria-label="Previous scenario" shortcut="↑" disabled={index === 0} onClick={() => onGo(-1)}>
        <ChevronUp aria-hidden />
      </Button>
      <span className="min-w-[44px] text-center font-mono text-[13px] font-semibold text-ink tabular-nums">
        {index + 1} / {total}
      </span>
      <Button size="icon-sm" aria-label="Next scenario" shortcut="↓" disabled={index >= total - 1} onClick={() => onGo(1)}>
        <ChevronDown aria-hidden />
      </Button>
    </span>
  );
}
