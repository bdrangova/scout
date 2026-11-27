import type { Bug, Gap } from "@scout/shared";
import { Tag } from "@/components/ui/tag";
import { useRunDetails } from "../details/run-details-context";

export interface ScenarioLinkedProps {
  gapIds: readonly string[];
  bugSlugs: readonly string[];
  gaps: readonly Gap[];
  bugs: readonly Bug[];
}

/** The bugs and gaps a scenario links to, as a compact "Linked" line under its header; each opens Run details at that bug or gap. An id the index does not define stays as plain text. */
export function ScenarioLinked({ gapIds, bugSlugs, gaps, bugs }: ScenarioLinkedProps) {
  const details = useRunDetails();
  if (gapIds.length + bugSlugs.length === 0) return null;
  const chip = "inline-flex h-6 max-w-[260px] items-center gap-1.5 rounded-full border-fine border-line bg-surface px-2 text-xs font-bold hover:bg-hover";
  return (
    <div data-slot="scenario-linked" className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 text-xs">
      <span className="font-semibold text-ink-muted">Linked</span>
      {bugSlugs.map((slug) => {
        const bug = bugs.find((candidate) => candidate.slug === slug);
        const title = bug?.title ?? slug;
        return (
          <button key={`bug:${slug}`} type="button" title={`Open bug ${title}`} disabled={details === null || bug === undefined} onClick={() => details?.open("bugs", `bug:${slug}`)} className={chip}>
            <Tag tone="err" size="sm">
              Bug
            </Tag>
            <span className="truncate">{title}</span>
          </button>
        );
      })}
      {gapIds.map((id) => {
        const gap = gaps.find((candidate) => candidate.id === id);
        const title = gap?.title ?? id;
        return (
          <button key={`gap:${id}`} type="button" title={`Open gap ${title}`} disabled={details === null || gap === undefined} onClick={() => details?.open("bugs", `gap:${id}`)} className={chip}>
            <Tag tone="warn" size="sm">
              Gap
            </Tag>
            <span className="truncate">{title}</span>
          </button>
        );
      })}
    </div>
  );
}
