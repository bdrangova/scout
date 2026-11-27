import { effectiveVerdict, scenarioReviewItem } from "@scout/shared";
import { useCallback, useMemo } from "react";
import { useSearchParams } from "react-router";
import { useOpenCommentRefs } from "@/components/layout/commented-only";
import { useReview } from "@/state/review-context";
import type { Scenario } from "./scenario-types";

/** `?unreviewed=1` on the Review page: the rail, the Grid and the stepping list only the scenarios still waiting for a verdict. */
export const UNREVIEWED_PARAM = "unreviewed";

/** Open comments of each scenario: on the scenario itself (video moments included) and on its screenshots and data files. */
export function useScenarioOpenComments(): (scenario: Scenario) => number {
  const openRefs = useOpenCommentRefs("scenario", "run-file");
  return useCallback(
    (scenario: Scenario) => {
      const { path, refs = [] } = scenarioReviewItem(scenario);
      return [path, ...refs].reduce((sum, ref) => sum + (openRefs.get(ref) ?? 0), 0);
    },
    [openRefs],
  );
}

export interface ScenarioFilterState {
  /** The "unreviewed only" switch is on. */
  unreviewedOnly: boolean;
  toggleUnreviewed: () => void;
  /** Scenarios with no verdict and no open comment (a commented one counts as reviewed); the switch is disabled at zero. */
  unreviewedCount: number;
  /** The scenarios the switch lets through, in order; `keep` (the open one) stays listed even when it no longer matches. */
  visible: readonly Scenario[];
  openComments: (scenario: Scenario) => number;
}

/** The Review page's one filter, kept in the URL so switching Grid / Full keeps it. */
export function useScenarioFilter(scenarios: readonly Scenario[], keep: string | null): ScenarioFilterState {
  const { fileReview } = useReview();
  const openComments = useScenarioOpenComments();
  const [searchParams, setSearchParams] = useSearchParams();
  const requested = searchParams.get(UNREVIEWED_PARAM) === "1";

  const unreviewed = useMemo(
    () =>
      new Set(
        scenarios
          .filter((scenario) => effectiveVerdict(fileReview(scenario.id), { path: scenario.id, fingerprint: scenario.fingerprint }) === "none" && openComments(scenario) === 0)
          .map((scenario) => scenario.id),
      ),
    [scenarios, fileReview, openComments],
  );
  const unreviewedOnly = requested && unreviewed.size > 0;
  const visible = useMemo(
    () => (unreviewedOnly ? scenarios.filter((scenario) => scenario.id === keep || unreviewed.has(scenario.id)) : scenarios),
    [unreviewedOnly, scenarios, unreviewed, keep],
  );

  const toggleUnreviewed = useCallback(
    () =>
      setSearchParams(
        (params) => {
          const updated = new URLSearchParams(params);
          if (updated.get(UNREVIEWED_PARAM) === "1") updated.delete(UNREVIEWED_PARAM);
          else updated.set(UNREVIEWED_PARAM, "1");
          return updated;
        },
        { replace: true },
      ),
    [setSearchParams],
  );

  return { unreviewedOnly, toggleUnreviewed, unreviewedCount: unreviewed.size, visible, openComments };
}
