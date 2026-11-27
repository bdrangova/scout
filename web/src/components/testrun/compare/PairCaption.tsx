import { Tag } from "@/components/ui/tag";
import { stepResultOf, stepTitle, type PairItem } from "./media-items";

/** Under a step's media: "Step 2", its label, a pass / fail chip and the captions of the two sides. */
export function PairCaption({ item }: { item: PairItem }) {
  const result = stepResultOf(item.step);
  const captions = [item.before?.caption, item.after?.caption].filter((caption): caption is string => caption !== undefined);
  return (
    <p className="m-0 flex min-w-0 items-baseline gap-2.5 text-[13.5px]" data-slot="evidence-caption" data-step={item.stepIndex}>
      <span className="shrink-0 text-xs font-semibold text-ink-muted">Step {item.stepIndex + 1}</span>
      <span className="min-w-0 truncate font-medium">{stepTitle(item)}</span>
      {result !== null && (
        <Tag size="sm" tone={result === "pass" ? "ok" : "err"} data-slot="step-result">
          {result === "pass" ? "Pass" : "Fail"}
        </Tag>
      )}
      {captions.length > 0 && <span className="min-w-0 truncate text-xs font-medium text-ink-muted">{captions.join(" · ")}</span>}
    </p>
  );
}
