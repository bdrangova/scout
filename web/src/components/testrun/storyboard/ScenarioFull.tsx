import { effectiveVerdict, fileIsUpdated, type TestRunDetail } from "@scout/shared";
import { useEffect, useState } from "react";
import { Markdown } from "@/components/common/Markdown";
import { CardActions } from "@/components/diff/CardActions";
import { Tag } from "@/components/ui/tag";
import { draftKey } from "@/lib/comment-drafts";
import { useReview } from "@/state/review-context";
import { useRunDetails } from "../details/run-details-context";
import { CollapsibleRow } from "../CollapsibleRow";
import { NotesRow } from "../RunRows";
import type { Chapter } from "../RunVideo";
import type { CompareMode } from "../compare/compare-mode";
import { ComparePair } from "../compare/ComparePair";
import { mediaItems } from "../compare/media-items";
import { PairCaption } from "../compare/PairCaption";
import { basename, entryName, EVIDENCE_KIND_LABEL } from "../scenario-evidence";
import { ScenarioComments } from "./ScenarioComments";
import { ScenarioHeader } from "./ScenarioHeader";
import { ScenarioLinked } from "./ScenarioLinked";
import { ScenarioMedia } from "./ScenarioMedia";
import type { Scenario } from "./scenario-types";
import { StepsTable } from "./StepsTable";
import { useScenarioVerdict } from "./useScenarioVerdict";

export interface ScenarioFullProps {
  scenario: Scenario;
  detail: TestRunDetail;
  sessionId: string;
  /** Zero-based index of the evidence item on show (the page's `n / m` control and arrow keys move it). */
  entryIndex: number;
  /** How a before / after screenshot pair is laid out (the toolbar's switch). */
  compareMode: CompareMode;
  /** The toolbar's Comment button and `C` bump this: it opens the composer. */
  commentToken: number;
}

/** How long the header pulses after the scenario moved on disk. */
const CHANGED_PULSE_MS = 2500;

/**
 * The Review page's Full view: the selected scenario using the whole content area. A compact header row, the bugs and gaps it links to, then
 * one evidence item as large as the area allows, its caption, the Steps, Notes and log excerpts as disclosures, and the verdict buttons at the bottom.
 * The comments sit in a slim column only while there are some or the composer is open.
 */
export function ScenarioFull({ scenario, detail, sessionId, entryIndex, compareMode, commentToken }: ScenarioFullProps) {
  const { state, fileReview, commentsFor, draftFor } = useReview();
  const verdicts = useScenarioVerdict();
  const details = useRunDetails();
  const scenarioKey = { kind: "scenario" as const, ref: scenario.id };
  const [composerOpen, setComposerOpen] = useState(draftFor(draftKey(scenarioKey)) !== "");
  const [focusToken, setFocusToken] = useState(commentToken);
  const [seen, setSeen] = useState(commentToken);
  const [pendingTimestamp, setPendingTimestamp] = useState<number | null>(null);
  if (seen !== commentToken) {
    setSeen(commentToken);
    setFocusToken((count) => count + 1);
    setComposerOpen(true);
  }

  const item = { path: scenario.id, fingerprint: scenario.fingerprint };
  const review = fileReview(scenario.id);
  const verdict = effectiveVerdict(review, item);
  const updated = fileIsUpdated(review, item);
  const pendingReject = state.pendingReject === scenario.id;
  const scenarioComments = commentsFor(scenarioKey);
  const draftBody = draftFor(draftKey(scenarioKey)).trim();

  // The scenario's evidence moved on disk while this view was mounted: pulse the header briefly.
  const [seenFingerprint, setSeenFingerprint] = useState(scenario.fingerprint);
  const [changedJustNow, setChangedJustNow] = useState(false);
  if (seenFingerprint !== scenario.fingerprint) {
    setSeenFingerprint(scenario.fingerprint);
    setChangedJustNow(true);
  }
  useEffect(() => {
    if (!changedJustNow) return;
    const timer = window.setTimeout(() => setChangedJustNow(false), CHANGED_PULSE_MS);
    return () => window.clearTimeout(timer);
  }, [changedJustNow, seenFingerprint]);

  const items = mediaItems(scenario);
  const media = items[Math.min(Math.max(entryIndex, 0), Math.max(items.length - 1, 0))];
  const entry = media?.type === "entry" ? media.entry : undefined;
  const file = entry !== undefined && entry.kind !== "video" ? entry : null;
  const fileComments = file === null ? [] : commentsFor({ kind: "run-file", ref: file.ref.path });
  const chapters: Chapter[] = scenario.evidence.screenshots.flatMap((shot) =>
    shot.atSec === undefined ? [] : [{ atSec: shot.atSec, label: shot.caption ?? basename(shot.path) }],
  );
  const timedComments = scenarioComments.filter((comment) => comment.timestampSec !== null);
  const showComments = scenarioComments.length > 0 || fileComments.length > 0 || composerOpen || pendingReject;
  const { index } = detail;
  const sides = { mode: index.mode, base: index.base, branch: index.branch };
  const hasSteps = (scenario.steps !== undefined && scenario.steps.length > 0) || scenario.stepsMarkdown !== undefined;

  return (
    <article aria-label={scenario.title} data-scenario={scenario.id} data-verdict={verdict} data-changed={changedJustNow || undefined} className="flex min-h-0 flex-1 flex-col">
      <div className="flex min-h-0 flex-1 max-[899px]:flex-col min-[900px]:flex-row">
        <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-y-auto">
          <div className="flex min-h-full min-w-0 flex-col gap-2.5 p-4">
            <ScenarioHeader scenario={scenario} updated={updated} changedJustNow={changedJustNow} />
            <ScenarioLinked gapIds={scenario.links.gaps} bugSlugs={scenario.links.bugs} gaps={index.gaps ?? []} bugs={index.bugs ?? []} />
            {media?.type === "pair" ? (
              <>
                <div data-slot="evidence-area" className="flex min-h-[60dvh] flex-1 basis-0 flex-col overflow-hidden">
                  <ComparePair key={media.stepIndex} sessionId={sessionId} item={media} mode={compareMode} sides={sides} />
                </div>
                <PairCaption item={media} />
              </>
            ) : entry !== undefined ? (
              <>
                <div data-slot="evidence-area" className="flex min-h-[60dvh] flex-1 basis-0 flex-col overflow-hidden">
                  <ScenarioMedia
                    key={entry.ref.path}
                    sessionId={sessionId}
                    entry={entry}
                    chapters={chapters}
                    timedComments={timedComments}
                    onCommentAt={(seconds) => {
                      setPendingTimestamp(Math.floor(seconds));
                      setFocusToken((count) => count + 1);
                      setComposerOpen(true);
                    }}
                  />
                </div>
                <p className="m-0 flex min-w-0 items-baseline gap-2.5 text-[13.5px]" data-slot="evidence-caption">
                  <span className="shrink-0 text-xs font-semibold text-ink-muted">{EVIDENCE_KIND_LABEL[entry.kind]}</span>
                  <span className="min-w-0 truncate font-medium" title={entry.ref.path}>
                    {entryName(entry)}
                  </span>
                  {entry.ref.layer !== undefined && (
                    <Tag size="sm" mono>
                      {entry.ref.layer}
                    </Tag>
                  )}
                </p>
              </>
            ) : (
              <p className="m-0 text-xs text-ink-muted">No evidence.</p>
            )}
            <div className="flex flex-col">
              {hasSteps && (
                <CollapsibleRow title="Steps" summary={scenario.steps?.length}>
                  {scenario.steps !== undefined && scenario.steps.length > 0 ? (
                    <StepsTable steps={scenario.steps} />
                  ) : (
                    scenario.stepsMarkdown !== undefined && <Markdown variant="untrusted" source={scenario.stepsMarkdown} />
                  )}
                </CollapsibleRow>
              )}
              <NotesRow notes={scenario.notes} />
            </div>
            {scenario.logs.length > 0 && (
              <ul aria-label="Log excerpts" className="m-0 flex list-none flex-wrap gap-x-4 gap-y-1 p-0 text-xs font-bold">
                {scenario.logs.map((log, position) => (
                  <li key={`${log.path}:${log.from}:${position}`}>
                    <button
                      type="button"
                      title={`${log.path}:${log.from}–${log.to}`}
                      disabled={details === null}
                      onClick={() => details?.open("logs", log.path, { from: log.from, to: log.to })}
                      className="underline underline-offset-2 hover:text-ink-muted"
                    >
                      Log excerpt{log.label !== undefined ? ` · ${log.label}` : ""}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
        {showComments && (
          <aside
            aria-label={`Comments on ${scenario.title}`}
            className="flex min-h-0 min-w-0 flex-col gap-3 overflow-y-auto border-line bg-paper-2 p-4 max-[899px]:max-h-[40%] max-[899px]:border-t-fine min-[900px]:w-[320px] min-[900px]:shrink-0 min-[900px]:border-l-fine"
          >
            <h3 className="m-0 text-[15px] font-bold">
              Comments
              {scenarioComments.length + fileComments.length > 0 && <span className="ml-1.5 font-medium text-ink-muted tabular-nums">{scenarioComments.length + fileComments.length}</span>}
            </h3>
            <ScenarioComments
              scenarioId={scenario.id}
              title={scenario.title}
              file={file}
              composerOpen={composerOpen}
              onCloseComposer={() => setComposerOpen(false)}
              pendingReject={pendingReject}
              focusToken={focusToken}
              pendingTimestamp={pendingTimestamp}
              onClearTimestamp={() => setPendingTimestamp(null)}
            />
          </aside>
        )}
      </div>
      <footer className="shrink-0 border-t-fine border-line bg-surface px-4 py-3">
        <CardActions
          verdict={verdict}
          pendingReject={pendingReject}
          reviewable
          hasDraft={draftBody !== ""}
          onApprove={() => verdicts.approve(scenario)}
          onReject={() => verdicts.reject(scenario)}
        />
      </footer>
    </article>
  );
}
