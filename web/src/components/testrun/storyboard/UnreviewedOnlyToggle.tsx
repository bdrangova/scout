import { CircleDashed } from "lucide-react";
import { cn } from "@/lib/utils";
import { Hint } from '@/components/ui/hint'

export interface UnreviewedOnlyToggleProps {
  /** Scenarios still waiting for a verdict: worn as a badge; at zero the toggle is disabled. */
  count: number;
  active: boolean;
  onToggle: () => void;
}

/** The scenario list's dashed-circle switch, next to the commented-only one: pressed, the rail, the Grid and the stepping keep to the scenarios without a verdict. */
export function UnreviewedOnlyToggle({ count, active, onToggle }: UnreviewedOnlyToggleProps) {
  const label = active ? "Show all scenarios" : count === 0 ? "No unreviewed scenarios" : "Show only unreviewed scenarios";
  return (
    <Hint label={label}>
    <button
      type="button"
      aria-pressed={active}
      aria-label="Unreviewed only"
      disabled={count === 0 && !active}
      onClick={onToggle}
      className={cn(
        "relative flex size-7 shrink-0 items-center justify-center rounded-md border-fine border-line text-ink-muted hover:bg-hover hover:text-ink disabled:pointer-events-none disabled:opacity-45",
        active && "border-ink bg-ink text-paper hover:bg-ink hover:text-paper",
      )}
    >
      <CircleDashed aria-hidden className="size-3.5" />
      {count > 0 && (
        <span aria-hidden className="absolute -top-[6px] -right-[7px] grid h-4 min-w-4 place-items-center rounded-full border-fine border-ink bg-yellow px-1 text-[10px] font-bold text-on-yellow tabular-nums">
          {count}
        </span>
      )}
      <span className="sr-only">, {count} unreviewed</span>
    </button>
    </Hint>
  );
}
