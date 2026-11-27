import type { TestRunMode } from "@scout/shared";
import { Tag } from "@/components/ui/tag";
import { sideLabel } from "./compare-labels";
import type { Side } from "./media-items";

export interface RunSides {
  mode: TestRunMode | undefined;
  /** The checkout or branch each side came from, when the index names them. */
  base: string | undefined;
  branch: string | undefined;
}

/** "Before: reproduces" / "After: fixed" (plain "Before" / "After" without a mode) and the checkout the side came from, in mono. */
export function SideLabel({ side, sides }: { side: Side; sides: RunSides }) {
  const name = side === "before" ? sides.base : sides.branch;
  return (
    <span data-slot="compare-label" data-side={side} className="inline-flex min-w-0 items-center gap-2">
      <Tag tone={side === "before" ? "warn" : "ok"}>{sideLabel(side, sides.mode)}</Tag>
      {name !== undefined && (
        <span className="min-w-0 truncate font-mono text-xs font-medium text-ink-muted" title={name}>
          {name}
        </span>
      )}
    </span>
  );
}
