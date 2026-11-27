import { effectiveVerdict, nextUnreviewedFile, scenarioReviewItem, type ReviewItem } from "@scout/shared";
import { ListChecks, MessageSquare } from "lucide-react";
import { useEffect, useMemo, useReducer, useRef, useState, type ReactNode } from "react";
import { Navigate, useLocation, useNavigate, useSearchParams } from "react-router";
import { EmptyState } from "@/components/common/EmptyState";
import { PageToolbar } from "@/components/common/PageToolbar";
import { ViewFade } from "@/components/common/ViewFade";
import { EvidenceNav } from "@/components/evidence/EvidenceNav";
import { clearVerdictUndo, undoLastVerdict } from "@/components/diff/useVerdictAction";
import { SpecViewSwitch } from "@/components/spec/SpecViewSwitch";
import { Button } from "@/components/ui/button";
import { Kbd } from "@/components/ui/kbd";
import { useRunDetails } from "@/components/testrun/details/run-details-context";
import { useCompareMode } from "@/components/testrun/compare/compare-mode";
import { CompareSwitch } from "@/components/testrun/compare/CompareSwitch";
import { canOverlay, mediaItems } from "@/components/testrun/compare/media-items";
import { ScenarioComplete } from "@/components/testrun/storyboard/ScenarioComplete";
import { ScenarioFull } from "@/components/testrun/storyboard/ScenarioFull";
import { ScenarioGrid } from "@/components/testrun/storyboard/ScenarioGrid";
import { ScenarioNav } from "@/components/testrun/storyboard/ScenarioNav";
import { ScenarioRailSection } from "@/components/testrun/storyboard/ScenarioRailSection";
import { useScenarioFilter } from "@/components/testrun/storyboard/scenario-filter";
import { useScenarioVerdict } from "@/components/testrun/storyboard/useScenarioVerdict";
import { useTestRunDetail } from "@/lib/detail-kind";
import { useRunPlace } from "@/lib/run-place";
import { searchString } from "@/lib/scope";
import { useSessionContext } from "@/lib/session-context";
import { specViewParams, type SpecView } from "@/lib/spec-view";
import { rememberView, viewOf } from "@/lib/view-memory";
import { useHotkeys, type HotkeyHandlers } from "@/lib/useHotkeys";
import { useReview } from "@/state/review-context";

/**
 * `/t/:id/review[/:scenarioId]`: the run's one page. Full (the default) shows the selected scenario using the whole content area (`ScenarioFull`),
 * Grid (`?mode=grid`) a tile per scenario; the Grid | Full switch, the scenario and evidence steppers and the one Comment button are in the toolbar row, the scenario list
 * is in the rail, and the end panel takes over once every scenario has a verdict. The URL and `review.ui.currentFile` follow each other.
 */
export function ReviewPage({ toolbarEnd }: { toolbarEnd?: ReactNode } = {}) {
  const { sessionId } = useSessionContext();
  const place = useRunPlace();
  const detail = useTestRunDetail();
  const { state, dispatch } = useReview();
  const verdicts = useScenarioVerdict();
  const details = useRunDetails();
  const { search } = useLocation();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const view = viewOf(searchParams, "review", sessionId);
  const scenarios = useMemo(() => [...detail.scenarios].sort((a, b) => a.order - b.order), [detail.scenarios]);
  const items = useMemo<ReviewItem[]>(() => scenarios.map(scenarioReviewItem), [scenarios]);
  const scenarioId = place.scenarioId;
  const urlScenario = scenarios.find((scenario) => scenario.id === scenarioId) ?? null;
  const urlId = urlScenario?.id ?? null;
  const stateScenario = state.review.ui.currentFile;
  const stateId = stateScenario !== null && scenarios.some((scenario) => scenario.id === stateScenario) ? stateScenario : null;
  const [commentToken, bumpComment] = useReducer((count: number) => count + 1, 0);
  const previousRef = useRef<{ url: string | null; state: string | null } | null>(null);
  // One filter for Full, Grid and the rail; in Full the open scenario stays listed after its verdict moves it out.
  const { unreviewedOnly, toggleUnreviewed, unreviewedCount, visible, openComments } = useScenarioFilter(scenarios, view === "grid" ? null : urlId);
  // The evidence item on show: the scenario's own, back to the first when the scenario changes.
  const [shown, setShown] = useState<{ id: string | null; index: number }>({ id: null, index: 0 });
  const entries = useMemo(() => (urlScenario ? mediaItems(urlScenario) : []), [urlScenario]);
  const entryIndex = shown.id === urlId ? Math.min(shown.index, Math.max(entries.length - 1, 0)) : 0;
  // A step's before / after pair has three layouts; Wipe and Blink need two screenshots, anything else is side by side.
  const [compareChoice, setCompareChoice] = useCompareMode();
  const onPair = entries[entryIndex]?.type === "pair";
  const overlay = canOverlay(entries[entryIndex]);
  const compareMode = overlay ? compareChoice : "side";

  // The undo belongs to this page: leaving it drops the toast.
  useEffect(() => clearVerdictUndo, []);

  // URL ↔ `review.ui.currentFile`: when the URL moves (a link, the back button, the first render) the review follows;
  // when only the review moves (advance, a hotkey) the URL follows. Decided from the values of the previous commit, so
  // StrictMode's double-invoked mount stays idempotent.
  useEffect(() => {
    const previous = previousRef.current;
    previousRef.current = { url: urlId, state: stateId };
    if (urlId === null || urlId === stateId) return;
    const urlMoved = previous === null || previous.url !== urlId;
    const stateMoved = previous !== null && previous.state !== stateId;
    if (stateMoved && !urlMoved && stateId !== null) {
      navigate(place.to(stateId, search), { replace: true });
    } else {
      dispatch({ type: "GO_TO", path: urlId });
    }
  }, [urlId, stateId, dispatch, navigate, place, search]);

  // Viewed is tracked by scenario id, in Full.
  useEffect(() => {
    if (urlId !== null && view === "full") dispatch({ type: "MARK_VIEWED", path: urlId });
  }, [urlId, view, dispatch]);

  useEffect(() => {
    const mode = view === "grid" ? "grid" : "swipe";
    if (state.review.ui.mode !== mode) dispatch({ type: "SET_MODE", mode });
  }, [view, state.review.ui.mode, dispatch]);

  // Nothing left to review: the view gives way to the end panel, only while that holds (a scenario that changed since
  // comes back as unreviewed). Any `GO_TO` (a step, the rail, "Back") leaves it.
  const ended = state.atEnd && nextUnreviewedFile(state.review, items) === null;

  function goTo(id: string) {
    dispatch({ type: "GO_TO", path: id });
  }

  function show(next: SpecView, id?: string) {
    rememberView("review", sessionId, next);
    navigate(place.to(id ?? urlId ?? undefined, searchString(specViewParams(searchParams, next))), { replace: true });
  }

  /** A grid tile or a rail row: Full, on that scenario. */
  function openInFull(id: string) {
    if (view === "grid") show("full", id);
    else goTo(id);
  }

  // At the end a step with no neighbour still leaves the end panel, on the current scenario.
  function stepScenario(delta: number) {
    if (!urlScenario) return;
    const index = visible.indexOf(urlScenario);
    const next = (index === -1 ? undefined : visible[index + delta]) ?? (ended ? urlScenario : undefined);
    if (next) goTo(next.id);
  }

  function stepEvidence(delta: number) {
    const next = entryIndex + delta;
    if (next >= 0 && next < entries.length) setShown({ id: urlId, index: next });
  }

  // The sheets are over the page: while Run details is open the review keys stay out of its way.
  const detailsOpen = details?.section != null;
  // `←` / `→` step the evidence, `↑` / `↓` (and `J` / `K`) the scenarios. Behind the end panel the cards are out of reach: the verdict keys do nothing.
  const stepHotkeys: HotkeyHandlers = {
    prevScenario: () => stepScenario(-1),
    nextScenario: () => stepScenario(1),
  };
  const fullHotkeys: HotkeyHandlers = {
    ...stepHotkeys,
    prev: () => stepEvidence(-1),
    next: () => stepEvidence(1),
    approve: () => {
      if (urlScenario) verdicts.approve(urlScenario);
    },
    reject: () => {
      if (!urlScenario) return;
      const rejecting = effectiveVerdict(state.review.files[urlScenario.id], { path: urlScenario.id, fingerprint: urlScenario.fingerprint }) === "rejected" || state.pendingReject === urlScenario.id;
      verdicts.reject(urlScenario);
      // A second `X` clears the verdict (or cancels the pending reject): nothing to type then.
      if (!rejecting) bumpComment();
    },
    comment: bumpComment,
    ...(onPair ? { section1: () => setCompareChoice("side") } : {}),
    ...(overlay ? { section2: () => setCompareChoice("wipe"), section3: () => setCompareChoice("blink") } : {}),
  };

  useHotkeys({
    ...(view === "grid" || detailsOpen ? {} : ended ? stepHotkeys : fullHotkeys),
    toggleGrid: () => show(view === "grid" ? "full" : "grid"),
    toggleFile: () => show("full"),
    undo: undoLastVerdict,
    // Esc is taken only while a reject waits for its comment; otherwise it belongs to the open sheet.
    ...(state.pendingReject !== null ? { cancel: () => dispatch({ type: "CANCEL_REJECT" }) } : {}),
  });

  const first = scenarios[0];

  // Keep the current scenario in the URL: the review's own current scenario while it still needs a verdict (after the
  // last approval it stays on the last one, and a scenario that changed since comes back as unreviewed elsewhere), else
  // the next unreviewed scenario, else the current one, else the first.
  // The redirect is rendered inside the page's own frame (rail block, toolbar), so nothing blinks out while it happens.
  let redirect: ReactNode = null;
  if (urlScenario === null && first) {
    const current = stateId === null ? undefined : scenarios.find((scenario) => scenario.id === stateId);
    const settled = current !== undefined && effectiveVerdict(state.review.files[current.id], { path: current.id, fingerprint: current.fingerprint }) !== "none";
    const unreviewed = settled ? nextUnreviewedFile(state.review, items) : null;
    const opening = unreviewed ?? stateId ?? first.id;
    redirect = <Navigate to={place.to(opening, search)} replace />;
  }

  const currentId = urlId ?? scenarioId;
  const position = urlScenario ? visible.indexOf(urlScenario) : -1;
  let content: ReactNode;
  if (!first) {
    content = (
      <div className="px-8 py-12">
        <EmptyState icon={ListChecks} title="No scenarios" description="The run's index lists no scenarios to review." />
      </div>
    );
  } else {
    content = (
      <>
        <PageToolbar aria-label="Scenarios" data-slot="review-toolbar">
          <SpecViewSwitch view={view} onChange={(next) => show(next)} label="Scenario view" />
          {view === "full" && urlScenario && position !== -1 && (
            <>
              <span className="inline-flex items-center gap-1.5">
                <span className="text-xs font-semibold text-ink-muted @max-[1100px]:sr-only">Scenario</span>
                <ScenarioNav index={position} total={visible.length} onGo={stepScenario} />
              </span>
              {entries.length > 1 && (
                <span className="inline-flex items-center gap-1.5">
                  <span className="text-xs font-semibold text-ink-muted @max-[1100px]:sr-only">Evidence</span>
                  <EvidenceNav index={entryIndex} total={entries.length} onGo={stepEvidence} />
                </span>
              )}
              {onPair && <CompareSwitch mode={compareMode} onChange={setCompareChoice} overlay={overlay} />}
              <Button size="sm" className="ml-auto" title="Comment" shortcut="C" onClick={bumpComment}>
                <MessageSquare aria-hidden />
                <span className="@max-[880px]:sr-only">Comment</span>
                <Kbd className="@max-[880px]:hidden">C</Kbd>
              </Button>
            </>
          )}
          {toolbarEnd && <div className={view === "full" && urlScenario && position !== -1 ? "flex items-center gap-1.5" : "ml-auto flex items-center gap-1.5"}>{toolbarEnd}</div>}
        </PageToolbar>
        {redirect !== null ? <div className="min-h-0 flex-1" /> : view === "grid" ? (
          <ViewFade view="grid" className="scroll-stable min-h-0 flex-1 overflow-y-auto">
            <div className="mx-auto w-full max-w-[1400px] px-4 py-4 md:px-6">
              <ScenarioGrid
                sessionId={sessionId}
                scenarios={visible}
                currentId={currentId}
                openComments={openComments}
                onOpen={openInFull}
                onApprove={(scenario) => verdicts.set(scenario, "approved")}
              />
            </div>
          </ViewFade>
        ) : urlScenario ? (
          <ViewFade view={`full:${urlScenario.id}`} className="flex min-h-0 flex-1 flex-col">
            <ScenarioFull key={urlScenario.id} scenario={urlScenario} detail={detail} sessionId={sessionId} entryIndex={entryIndex} compareMode={compareMode} commentToken={commentToken} />
          </ViewFade>
        ) : null}
      </>
    );
  }

  return (
    <main className="flex h-[calc(100dvh-var(--shell-h))] min-w-0 flex-col" data-view={view}>
      {redirect}
      <ScenarioRailSection
        scenarios={visible}
        total={scenarios.length}
        currentId={view === "full" ? urlId : null}
        openComments={openComments}
        onSelect={openInFull}
        unreviewed={{ count: unreviewedCount, active: unreviewedOnly, onToggle: toggleUnreviewed }}
      />
      {ended && first ? (
        <ScenarioComplete onBack={() => goTo(currentId)}>{content}</ScenarioComplete>
      ) : (
        content
      )}
    </main>
  );
}
