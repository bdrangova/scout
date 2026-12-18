import type { CommentKind, CommentTarget } from "@scout/shared";
import { X } from "lucide-react";
import { useMemo, useState } from "react";
import { CommentBox } from "@/components/common/CommentBox";
import { CommentList } from "@/components/common/CommentList";
import { Segmented, SegmentedItem } from "@/components/ui/segmented";
import { Tag } from "@/components/ui/tag";
import { draftKey } from "@/lib/comment-drafts";
import { formatDuration } from "@/lib/format";
import { useReview } from "@/state/review-context";
import { useCommentActions } from "@/state/useCommentActions";
import { CommentKindPicker } from "../CommentKindPicker";
import { entryName, type EvidenceEntry } from "../scenario-evidence";
import { Hint } from '@/components/ui/hint'

export interface ScenarioCommentsProps {
  scenarioId: string;
  title: string;
  /** The evidence item on show when it takes comments of its own (a screenshot or data file); null for a video or no evidence. */
  file: EvidenceEntry | null;
  /** The composer is shown while open (the toolbar's Comment button, `C`, a reject waiting for its comment). */
  composerOpen: boolean;
  onCloseComposer: () => void;
  /** A reject waits for its comment: the composer reads "Why reject …?" and is always open. */
  pendingReject: boolean;
  /** Bumped by the Comment button and `C`: moves focus into the composer. */
  focusToken: number;
  /** Set by "Comment at 0:42"; the next scenario comment carries it as `timestampSec`. */
  pendingTimestamp: number | null;
  onClearTimestamp: () => void;
}

/**
 * The scenario's comments: the open and resolved ones on the scenario and on the evidence item on show, and the one composer. The comment kinds
 * (Not clear, Incorrect, Expected behaviour) and the choice between the scenario and the file sit inside the open composer only.
 */
export function ScenarioComments({ scenarioId, title, file, composerOpen, onCloseComposer, pendingReject, focusToken, pendingTimestamp, onClearTimestamp }: ScenarioCommentsProps) {
  const { dispatch, commentsFor, draftFor, setDraft } = useReview();
  const actions = useCommentActions();
  const [kind, setKind] = useState<CommentKind | null>(null);
  // Viewing a screenshot or data file, a comment goes on it unless the reviewer picks the scenario.
  const [choice, setOn] = useState<"scenario" | "file" | null>(null);
  const on = choice ?? (file !== null ? "file" : "scenario");
  const scenarioTarget = useMemo<CommentTarget>(() => ({ kind: "scenario", ref: scenarioId }), [scenarioId]);
  const fileTarget = useMemo<CommentTarget | null>(() => (file === null ? null : { kind: "run-file", ref: file.ref.path }), [file]);
  const onFile = fileTarget !== null && on === "file" && !pendingReject;
  const target = onFile ? fileTarget : scenarioTarget;
  const fileName = file === null ? "" : entryName(file);
  const fileComments = fileTarget === null ? [] : commentsFor(fileTarget);
  const open = composerOpen || pendingReject;

  function close() {
    setKind(null);
    onClearTimestamp();
    onCloseComposer();
  }

  return (
    <div className="flex flex-col gap-3">
      <CommentList comments={commentsFor(scenarioTarget)} {...actions} />
      {fileComments.length > 0 && (
        <div className="flex flex-col gap-2">
          <h4 className="m-0 truncate text-xs font-bold text-ink-muted" title={fileName}>
            On {fileName}
          </h4>
          <CommentList comments={fileComments} {...actions} />
        </div>
      )}
      {open && (
        <CommentBox
          label={pendingReject ? `Why reject ${title}?` : onFile ? `Comment on ${fileName}` : `Comment on ${title}`}
          pendingReject={pendingReject}
          focusToken={focusToken}
          above={
            <>
              {fileTarget !== null && !pendingReject && (
                <Segmented aria-label="Comment on" className="w-fit">
                  <SegmentedItem pressed={!onFile} onClick={() => setOn("scenario")}>
                    Scenario
                  </SegmentedItem>
                  <SegmentedItem pressed={onFile} title={fileName} onClick={() => setOn("file")}>
                    <span className="max-w-[160px] truncate">{fileName}</span>
                  </SegmentedItem>
                </Segmented>
              )}
              <CommentKindPicker value={kind} onChange={setKind} />
              {pendingTimestamp !== null && !onFile && (
                <Tag tone="info" mono pill className="w-fit gap-1.5 pr-1">
                  attached to {formatDuration(pendingTimestamp)}
                  <Hint label="Detach timestamp">
                    <button type="button" aria-label="Detach timestamp" onClick={onClearTimestamp} className="inline-flex size-4 items-center justify-center rounded-full hover:bg-hover">
                      <X aria-hidden />
                    </button>
                  </Hint>
                </Tag>
              )}
            </>
          }
          draft={draftFor(draftKey(target))}
          onDraftChange={(text) => setDraft(draftKey(target), text)}
          onCancel={close}
          onSubmit={(body) => {
            dispatch({
              type: "ADD_COMMENT",
              target,
              body,
              ...(onFile ? {} : { timestampSec: pendingTimestamp }),
              ...(kind !== null && { kind }),
            });
            close();
          }}
          onCancelReject={() => dispatch({ type: "CANCEL_REJECT" })}
        />
      )}
    </div>
  );
}
