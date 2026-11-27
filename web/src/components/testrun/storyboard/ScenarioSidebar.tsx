import { effectiveVerdict, fileIsUpdated } from "@scout/shared";
import { MessageSquare } from "lucide-react";
import { StatusDot } from "@/components/ui/status-dot";
import { Tag } from "@/components/ui/tag";
import {
  SCENARIO_STATUS_LABEL,
  SCENARIO_STATUS_TONE,
} from "@/lib/scenario-status";
import { VERDICT_STYLE, verdictKind } from "@/lib/verdict";
import { cn } from "@/lib/utils";
import { useReview } from "@/state/review-context";
import type { Scenario } from "./scenario-types";

export interface ScenarioSidebarProps {
  /** In display order. */
  scenarios: readonly Scenario[];
  currentId: string | null;
  /** Open comments of a scenario, its evidence included. */
  openComments: (scenario: Scenario) => number;
  onSelect: (id: string) => void;
}

/** The storyboard's index: a row per scenario with its status dot, the effective verdict icon, an "updated" flag and the current one highlighted. */
export function ScenarioSidebar({
  scenarios,
  currentId,
  openComments,
  onSelect,
}: ScenarioSidebarProps) {
  const { fileReview } = useReview();
  return (
    <nav aria-label="Scenarios" className="flex flex-col gap-1">
      <ol className="m-0 flex list-none flex-col gap-1 p-0">
        {scenarios.map((scenario) => {
          const item = { path: scenario.id, fingerprint: scenario.fingerprint };
          const review = fileReview(scenario.id);
          const open = openComments(scenario);
          const kind = verdictKind(effectiveVerdict(review, item), open);
          const style = VERDICT_STYLE[kind];
          const Icon = style.icon;
          const current = scenario.id === currentId;
          return (
            <li key={scenario.id}>
              <button
                type="button"
                data-scenario={scenario.id}
                data-verdict={kind}
                aria-current={current ? "true" : undefined}
                onClick={() => onSelect(scenario.id)}
                className={cn(
                  "flex w-full items-center gap-2 rounded-lg border-fine border-transparent px-2.5 py-2 text-left text-[13px] font-semibold hover:bg-hover",
                  current && "border-ink bg-surface",
                )}
              >
                <StatusDot
                  tone={SCENARIO_STATUS_TONE[scenario.status]}
                  label={SCENARIO_STATUS_LABEL[scenario.status]}
                />
                <span className="min-w-0 flex-1 truncate">
                  {scenario.title}
                </span>
                {open > 0 && (
                  <span
                    aria-label={`${open} open ${open === 1 ? "comment" : "comments"}`}
                    title={`${open} open ${open === 1 ? "comment" : "comments"}`}
                    className="inline-flex shrink-0 items-center gap-1 text-xs font-medium text-ink-muted tabular-nums"
                  >
                    <MessageSquare aria-hidden className="size-3.5" />
                    {open}
                  </span>
                )}
                {scenario.links.bugs.length > 0 && (
                  <Tag
                    tone="err"
                    size="sm"
                    data-slot="linked-bugs"
                    title={`${scenario.links.bugs.length} linked ${scenario.links.bugs.length === 1 ? "bug" : "bugs"}`}
                    aria-label={`${scenario.links.bugs.length} linked ${scenario.links.bugs.length === 1 ? "bug" : "bugs"}`}
                  >
                    Bug {scenario.links.bugs.length}
                  </Tag>
                )}
                {scenario.links.gaps.length > 0 && (
                  <Tag
                    tone="warn"
                    size="sm"
                    data-slot="linked-gaps"
                    title={`${scenario.links.gaps.length} linked ${scenario.links.gaps.length === 1 ? "gap" : "gaps"}`}
                    aria-label={`${scenario.links.gaps.length} linked ${scenario.links.gaps.length === 1 ? "gap" : "gaps"}`}
                  >
                    Gap {scenario.links.gaps.length}
                  </Tag>
                )}
                {fileIsUpdated(review, item) && (
                  <Tag tone="warn" size="sm">
                    updated
                  </Tag>
                )}
                <Icon
                  aria-label={style.label}
                  role="img"
                  className={cn("size-4 shrink-0", style.iconClassName)}
                />
              </button>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
