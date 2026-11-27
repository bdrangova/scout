import { Tag } from "@/components/ui/tag";
import { SCENARIO_STATUS_LABEL, SCENARIO_STATUS_TONE } from "@/lib/scenario-status";
import { cn } from "@/lib/utils";
import { scenarioAccentClass } from "./scenario-accent";
import type { Scenario } from "./scenario-types";

export interface ScenarioHeaderProps {
  scenario: Scenario;
  /** The verdict is stale: the scenario changed since it was given. */
  updated: boolean;
  /** The scenario moved on disk a moment ago: the row pulses. */
  changedJustNow: boolean;
}

/** One compact row: the title, the scenario's result and the layer chips. The accent bar wears the status colour. */
export function ScenarioHeader({ scenario, updated, changedJustNow }: ScenarioHeaderProps) {
  const layers = scenario.layers ?? [];
  return (
    <header data-slot="scenario-header" className={cn(scenarioAccentClass(scenario.status), "flex min-w-0 flex-wrap items-center gap-x-2.5 gap-y-1.5", changedJustNow && "animate-pulse")}>
      <span aria-hidden className="h-5 w-1 shrink-0 rounded-full border-fine border-fill-line bg-ft" />
      <h2 className="m-0 min-w-0 truncate text-base font-bold" title={scenario.title}>
        {scenario.title}
      </h2>
      <Tag tone={SCENARIO_STATUS_TONE[scenario.status]} data-slot="scenario-status">
        {SCENARIO_STATUS_LABEL[scenario.status]}
      </Tag>
      {updated && (
        <Tag tone="warn" data-slot="updated-flag" title="The scenario changed since your verdict">
          Updated
        </Tag>
      )}
      {layers.length > 0 && (
        <ul aria-label="Layers" className="m-0 flex list-none flex-wrap gap-1.5 p-0">
          {layers.map((layer) => (
            <li key={layer.name}>
              <Tag tone={SCENARIO_STATUS_TONE[layer.status]} size="sm" title={layer.note}>
                {layer.name} · {SCENARIO_STATUS_LABEL[layer.status]}
              </Tag>
            </li>
          ))}
        </ul>
      )}
    </header>
  );
}
