import type { TestRunDetail } from "@scout/shared";
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MotionGlobalConfig } from "motion/react";
import { StrictMode } from "react";
import { MemoryRouter, Route, Routes } from "react-router";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { ShellConfigProvider } from "@/components/layout/ShellConfigProvider";
import { SessionShell } from "@/components/layout/SessionShell";
import { SessionContext } from "@/lib/session-context";
import {
  commentFixture,
  fp,
  reviewFixture,
  reviewResponseFixture,
  SESSION_ID,
  testRunDetailFixture,
  withChangedScenario,
} from "@/test/fixtures";
import { mockReviewApi } from "@/test/mock-api";
import { stubEventSource } from "@/test/mock-event-source";
import { stubRunResources } from "@/test/run-fetch";
import { ReviewProvider } from "@/state/ReviewProvider";
import { ThemeProvider } from "@/theme/ThemeProvider";
import { ReviewPage } from "./ReviewPage";
import { rail } from "./rail-query";
import { Where } from "./run-page-parts";

vi.mock("sonner", async () => (await import("@/test/mock-sonner")).sonnerModuleMock());
vi.mock("@streamdown/mermaid", () => ({
  mermaid: {
    name: "mermaid",
    type: "diagram",
    language: "mermaid",
    getMermaid: () => ({ initialize() {}, render: async () => ({ svg: "" }) }),
  },
}));
vi.mock("media-chrome/react", () => {
  const passthrough = ({ children }: { children?: React.ReactNode }) => (
    <div>{children}</div>
  );
  return {
    MediaController: passthrough,
    MediaControlBar: passthrough,
    MediaPlayButton: passthrough,
    MediaTimeRange: passthrough,
    MediaTimeDisplay: passthrough,
    MediaMuteButton: passthrough,
    MediaFullscreenButton: passthrough,
  };
});

/** The page in the real test-run shell (bar, rail, hotkeys), StrictMode on like the dev build. */
function renderReview(
  path: string,
  detail: TestRunDetail = testRunDetailFixture,
  review = reviewResponseFixture(),
) {
  stubEventSource();
  const api = mockReviewApi(review);
  stubRunResources({
    "run/scenarios/s1-pass/data/out.json": '{"rows":3,"ok":true}',
    "run/logs/run.log": "boot ok\nlistening on 4546\nrequest /items\ndone\nwarn: slow query\nerror: empty result\nstack frame\nstack frame\nclosed",
  });
  render(
    <StrictMode>
      <ThemeProvider defaultTheme="light">
        <MemoryRouter initialEntries={[path]}>
          <Routes>
            <Route
              path="/t/:id"
              element={
                <SessionContext.Provider
                  value={{ sessionId: SESSION_ID, detail, reload: () => {} }}
                >
                  <ShellConfigProvider kind="test-run">
                    <ReviewProvider>
                      <SessionShell />
                    </ReviewProvider>
                  </ShellConfigProvider>
                </SessionContext.Provider>
              }
            >
              <Route path="review" element={<ReviewPage />} />
              <Route path="review/:scenarioId" element={<ReviewPage />} />
              <Route path="submit" element={<h2>Submit page</h2>} />
            </Route>
          </Routes>
          <Where />
        </MemoryRouter>
      </ThemeProvider>
    </StrictMode>,
  );
  return api;
}

const BASE = `/t/${SESSION_ID}/review`;
const scenario = (name: string) => screen.getByRole("article", { name });
const sidebar = () =>
  within(rail()).getByRole("navigation", { name: "Scenarios" });
const SHOT = "run:scenarios/s1-pass/screenshots/s1-01-a.png";
const toolbar = () => within(screen.getByRole("toolbar", { name: "Scenarios" }));
const shown = (article: HTMLElement) => article.querySelector<HTMLElement>("[data-evidence]");
const caption = (article: HTMLElement) => article.querySelector<HTMLElement>('[data-slot="evidence-caption"]');

describe("Test run review", () => {
  beforeAll(() => {
    MotionGlobalConfig.skipAnimations = true;
  });

  beforeEach(() => {
    window.localStorage.clear();
  });

  afterAll(() => {
    vi.unstubAllGlobals();
  });

  it("puts the scenario list in the rail, ordered by scenario.order, and shows only the current scenario", async () => {
    const [s1, s2, s3] = testRunDetailFixture.scenarios;
    if (!s1 || !s2 || !s3) throw new Error("fixture too small");
    const detail: TestRunDetail = {
      ...testRunDetailFixture,
      scenarios: [
        { ...s1, order: 2 },
        { ...s2, order: 1 },
        { ...s3, order: 0 },
      ],
    };
    renderReview(BASE, detail);
    await screen.findByRole("article", { name: "Export" });
    expect(
      within(sidebar())
        .getAllByRole("button")
        .map((button) => button.getAttribute("data-scenario")),
    ).toEqual(["s3-gap", "s2-fail", "s1-pass"]);
    expect(
      screen
        .getAllByRole("article")
        .filter((article) => article.hasAttribute("data-scenario"))
        .map((article) => article.getAttribute("data-scenario")),
    ).toEqual(["s3-gap"]);
    // The list is in the rail, not beside the scenario.
    expect(rail()).toContainElement(sidebar());
    expect(
      within(scenario("Export")).queryByRole("navigation", { name: "Scenarios" }),
    ).toBeNull();
  });

  it("highlights the route scenario as current and shows steps, status and layers", async () => {
    renderReview(`${BASE}/s2-fail`);
    await screen.findByRole("article", { name: "Empty result" });
    expect(
      within(sidebar()).getByRole("button", { name: /Empty result/ }),
    ).toHaveAttribute("aria-current", "true");
    expect(
      within(sidebar()).getByRole("button", { name: /Happy path/ }),
    ).not.toHaveAttribute("aria-current");
    const failing = scenario("Empty result");
    expect(within(failing).getByText("Fail")).toBeInTheDocument();
    expect(
      within(failing).getByRole("list", { name: "Layers" }),
    ).toHaveTextContent("e2e · Fail");
    // The steps are a disclosure under the media, collapsed until asked for.
    expect(within(failing).queryByText(/Filter to a value with no matches/)).toBeNull();
    await userEvent.setup().click(within(failing).getByRole("button", { name: /Steps/ }));
    expect(
      await within(failing).findByText(/Filter to a value with no matches/),
    ).toBeInTheDocument();
    expect(screen.queryByRole("article", { name: "Happy path" })).toBeNull();
  });

  it("shows the evidence first, then the collapsed Steps, with the verdict buttons at the bottom and no Comment button of its own", async () => {
    renderReview(BASE);
    const happy = await screen.findByRole("article", { name: "Happy path" });
    const media = within(happy).getByText("Full run").closest("[data-slot='evidence-caption']");
    const area = happy.querySelector('[data-slot="evidence-area"]');
    const steps = within(happy).getByRole("button", { name: /Steps/ });
    expect(steps).toHaveAttribute("aria-expanded", "false");
    expect(within(happy).queryByRole("table", { name: "Steps" })).toBeNull();
    const before = Node.DOCUMENT_POSITION_FOLLOWING;
    expect(area!.compareDocumentPosition(media as Node) & before).toBeTruthy();
    expect(media!.compareDocumentPosition(steps) & before).toBeTruthy();
    await userEvent.setup().click(steps);
    expect(within(happy).getByRole("table", { name: "Steps" })).toHaveTextContent("Open the feature");
    expect(within(happy).getByRole("button", { name: "Approve" })).toBeInTheDocument();
    expect(within(happy).getByRole("button", { name: "Reject" })).toBeInTheDocument();
    // One comment entry: the toolbar's.
    expect(within(happy).queryByRole("button", { name: "Comment" })).toBeNull();
    expect(toolbar().getByRole("button", { name: /^Comment/ })).toBeInTheDocument();
  });

  it("saves a verdict pinned to the scenario fingerprint", async () => {
    const api = renderReview(BASE);
    const user = userEvent.setup();
    await user.click(
      await within(
        await screen.findByRole("article", { name: "Happy path" }),
      ).findByRole("button", { name: "Approve" }),
    );
    await waitFor(() => expect(api.puts.at(-1)?.review.files["s1-pass"]).toBeDefined());
    const saved = api.puts.at(-1)?.review.files["s1-pass"];
    expect(saved).toEqual({
      verdict: "approved",
      fingerprint: testRunDetailFixture.scenarios[0]?.fingerprint,
      viewed: true,
    });
    expect(
      within(sidebar()).getByRole("img", { name: "Approved" }),
    ).toBeInTheDocument();
  });

  it("flags a scenario that changed since its verdict as updated and drops the verdict", async () => {
    const stored = reviewResponseFixture(
      reviewFixture({
        files: {
          "s1-pass": {
            verdict: "approved",
            fingerprint: fp("scenario:s1-pass:v1"),
            viewed: true,
          },
        },
      }),
    );
    renderReview(
      BASE,
      withChangedScenario(testRunDetailFixture, "s1-pass"),
      stored,
    );
    await screen.findByRole("article", { name: "Happy path" });
    expect(within(sidebar()).getByText("updated")).toBeInTheDocument();
    expect(
      within(scenario("Happy path")).getByText("Updated"),
    ).toBeInTheDocument();
    expect(scenario("Happy path")).toHaveAttribute("data-verdict", "none");
  });

  it("shows no updated flag while the fingerprint still matches", async () => {
    const stored = reviewResponseFixture(
      reviewFixture({
        files: {
          "s1-pass": {
            verdict: "approved",
            fingerprint: fp("scenario:s1-pass:v1"),
            viewed: true,
          },
        },
      }),
    );
    renderReview(BASE, testRunDetailFixture, stored);
    await screen.findByRole("article", { name: "Happy path" });
    expect(screen.queryByText("updated")).not.toBeInTheDocument();
    expect(scenario("Happy path")).toHaveAttribute("data-verdict", "approved");
  });

  async function addScenarioComment(
    user: ReturnType<typeof userEvent.setup>,
    kind: string | null,
  ) {
    await screen.findByRole("article", { name: "Empty result" });
    // The one entry: the toolbar's Comment button. The kinds appear only inside the open composer.
    expect(screen.queryByRole("button", { name: "Incorrect" })).toBeNull();
    await user.click(toolbar().getByRole("button", { name: /^Comment/ }));
    const section = within(screen.getByRole("complementary", { name: "Comments on Empty result" }));
    // Viewing a screenshot, the composer starts on it: pick the scenario.
    const onScenario = section.queryByRole("button", { name: "Scenario" });
    if (onScenario) await user.click(onScenario);
    if (kind !== null)
      await user.click(section.getByRole("button", { name: kind }));
    await user.type(section.getByRole("textbox"), "The banner copy is wrong");
    await user.click(section.getByRole("button", { name: "Comment" }));
    return section;
  }

  it("stores the picked kind on a scenario comment", async () => {
    const api = renderReview(`${BASE}/s2-fail`);
    const user = userEvent.setup();
    await addScenarioComment(user, "Incorrect");
    await waitFor(() => expect(api.puts.at(-1)?.review.comments.length ?? 0).toBeGreaterThan(0));
    expect(api.puts.at(-1)?.review.comments[0]).toMatchObject({
      target: { kind: "scenario", ref: "s2-fail" },
      body: "The banner copy is wrong",
      kind: "incorrect",
    });
  });

  it("comments on the screenshot being viewed by default, counts the scenario as reviewed and stays on it", async () => {
    const api = renderReview(`${BASE}/s2-fail`);
    const user = userEvent.setup();
    await screen.findByRole("article", { name: "Empty result" });
    await user.click(toolbar().getByRole("button", { name: /^Comment/ }));
    const section = within(screen.getByRole("complementary", { name: "Comments on Empty result" }));
    await user.type(section.getByRole("textbox"), "Cut off");
    await user.click(section.getByRole("button", { name: "Comment" }));
    await waitFor(() => expect(api.puts.at(-1)?.review.comments.length ?? 0).toBeGreaterThan(0));
    expect(api.puts.at(-1)?.review.comments[0]?.target.kind).toBe("run-file");
    expect(screen.getByTestId("where")).toHaveTextContent(`${BASE}/s2-fail`);
    expect(within(sidebar()).getByRole("button", { name: /Empty result.*1 open comment/ })).toBeInTheDocument();
  });

  it("stores a comment without a kind when none is picked", async () => {
    const api = renderReview(`${BASE}/s2-fail`);
    const user = userEvent.setup();
    await addScenarioComment(user, null);
    await waitFor(() => expect(api.puts.at(-1)?.review.comments.length ?? 0).toBeGreaterThan(0));
    expect(api.puts.at(-1)?.review.comments[0]).not.toHaveProperty("kind");
  });

  it("navigates to review/:scenarioId from the rail and keeps it as the current scenario", async () => {
    const api = renderReview(BASE);
    const user = userEvent.setup();
    await screen.findByRole("article", { name: "Happy path" });
    await user.click(within(sidebar()).getByRole("button", { name: /Export/ }));
    expect(screen.getByTestId("where")).toHaveTextContent(`${BASE}/s3-gap`);
    expect(
      within(sidebar()).getByRole("button", { name: /Export/ }),
    ).toHaveAttribute("aria-current", "true");
    expect(
      await screen.findByRole("article", { name: "Export" }),
    ).toBeInTheDocument();
    expect(screen.queryByRole("article", { name: "Happy path" })).toBeNull();
    await waitFor(() =>
      expect(api.puts.at(-1)?.review.ui.currentFile).toBe("s3-gap"),
    );
  });

  it("a log excerpt opens Run details at that log, and a linked bug opens it at that bug", async () => {
    renderReview(BASE);
    const user = userEvent.setup();
    const happy = await screen.findByRole("article", { name: "Happy path" });
    await user.click(within(happy).getByRole("button", { name: /^Log excerpt/ }));
    const sheet = await screen.findByRole("dialog", { name: "Run details" });
    expect(screen.getByTestId("where")).toHaveTextContent("details=logs");
    expect(screen.getByTestId("where")).toHaveTextContent("item=");
    expect(await within(sheet).findByText(/boot ok/)).toBeInTheDocument();
    cleanup();
    renderReview(`${BASE}/s2-fail`);
    const failing = await screen.findByRole("article", { name: "Empty result" });
    const linked = within(failing).getByRole("button", { name: /Bug\s*Empty result shows an error/ });
    await user.click(linked);
    const bugs = await screen.findByRole("dialog", { name: "Run details" });
    expect(screen.getByTestId("where")).toHaveTextContent("details=bugs");
    expect(within(bugs).getAllByText("Empty result shows an error").length).toBeGreaterThan(0);
    expect(within(sidebar()).getByRole("button", { name: /Empty result/ }).querySelector('[data-slot="linked-bugs"]')).not.toBeNull();
  });

  describe("verdict toggle", () => {
    const stored = (verdict: "approved" | "rejected") =>
      reviewResponseFixture(
        reviewFixture({
          files: {
            "s1-pass": {
              verdict,
              fingerprint: fp("scenario:s1-pass:v1"),
              viewed: true,
            },
          },
        }),
      );
    const lastVerdict = (api: ReturnType<typeof renderReview>) =>
      api.puts.at(-1)?.review.files["s1-pass"]?.verdict;

    it("clears the verdict when Approve is clicked on an approved scenario, with an Undo toast", async () => {
      const { toast } = await import("sonner");
      const api = renderReview(`${BASE}/s1-pass`, testRunDetailFixture, stored("approved"));
      const user = userEvent.setup();
      const happy = await screen.findByRole("article", { name: "Happy path" });
      const approve = within(happy).getByRole("button", { name: "Approve" });
      expect(approve).toHaveAttribute("aria-pressed", "true");
      await user.click(approve);
      expect(approve).toHaveAttribute("aria-pressed", "false");
      expect(happy).toHaveAttribute("data-verdict", "none");
      await waitFor(() => expect(lastVerdict(api)).toBe("none"));
      expect(toast).toHaveBeenLastCalledWith("Cleared verdict · Happy path", expect.objectContaining({ id: "verdict-undo" }));
      // Z brings the verdict back.
      fireEvent.keyDown(window, { key: "z" });
      await waitFor(() => expect(lastVerdict(api)).toBe("approved"));
    });

    it("clears a rejection when Reject is clicked again", async () => {
      const api = renderReview(`${BASE}/s1-pass`, testRunDetailFixture, stored("rejected"));
      const user = userEvent.setup();
      const happy = await screen.findByRole("article", { name: "Happy path" });
      const reject = within(happy).getByRole("button", { name: "Reject" });
      expect(reject).toHaveAttribute("aria-pressed", "true");
      await user.click(reject);
      expect(reject).toHaveAttribute("aria-pressed", "false");
      await waitFor(() => expect(lastVerdict(api)).toBe("none"));
    });

    it("A and X clear the verdict they already set", async () => {
      const approved = renderReview(`${BASE}/s1-pass`, testRunDetailFixture, stored("approved"));
      const happy = await screen.findByRole("article", { name: "Happy path" });
      expect(happy).toHaveAttribute("data-verdict", "approved");
      fireEvent.keyDown(window, { key: "a" });
      await waitFor(() => expect(lastVerdict(approved)).toBe("none"));
      expect(happy).toHaveAttribute("data-verdict", "none");
      cleanup();
      const rejected = renderReview(`${BASE}/s1-pass`, testRunDetailFixture, stored("rejected"));
      const again = await screen.findByRole("article", { name: "Happy path" });
      expect(again).toHaveAttribute("data-verdict", "rejected");
      fireEvent.keyDown(window, { key: "x" });
      await waitFor(() => expect(lastVerdict(rejected)).toBe("none"));
    });
  });

  describe("Grid and Full", () => {
    it("opens in Full, flips to Grid from the toolbar, and a tile opens its scenario in Full", async () => {
      renderReview(BASE);
      const user = userEvent.setup();
      await screen.findByRole("article", { name: "Happy path" });
      // No view switch in the session bar or the rail: it is in the page's toolbar row.
      expect(within(screen.getAllByRole("banner")[0]!).queryByRole("group", { name: "Review mode" })).toBeNull();
      expect(within(rail()).queryByRole("group", { name: "Scenario view" })).toBeNull();
      expect(toolbar().getByRole("button", { name: "Full" })).toHaveAttribute("aria-pressed", "true");
      await user.click(toolbar().getByRole("button", { name: "Grid" }));
      await waitFor(() => expect(screen.getByTestId("where")).toHaveTextContent(`${BASE}/s1-pass?mode=grid`));
      const grid = await screen.findByRole("list", { name: "All scenarios" });
      expect(
        within(grid)
          .getAllByRole("listitem")
          .map((tile) => tile.getAttribute("data-scenario")),
      ).toEqual(["s1-pass", "s2-fail", "s3-gap"]);
      expect(grid.querySelector("[data-current]")).toHaveAttribute("data-scenario", "s1-pass");
      expect(within(grid).getByText("1 video · 1 screenshot · 1 data file")).toBeInTheDocument();
      expect(screen.queryByRole("article", { name: "Happy path" })).toBeNull();
      // The status filter row is gone.
      expect(screen.queryByRole("group", { name: "Show scenarios" })).toBeNull();

      await user.click(within(grid).getByRole("button", { name: "Export" }));
      await waitFor(() => expect(screen.getByTestId("where")).toHaveTextContent(`${BASE}/s3-gap`));
      expect(screen.getByTestId("where")).not.toHaveTextContent("mode=");
      expect(await screen.findByRole("article", { name: "Export" })).toBeInTheDocument();
      expect(screen.queryByRole("list", { name: "All scenarios" })).toBeNull();
    });

    it("← → step the evidence item, ↑ ↓ (and J K) the scenarios", async () => {
      renderReview(`${BASE}/s1-pass`);
      const happy = await screen.findByRole("article", { name: "Happy path" });
      expect(shown(happy)).toHaveAttribute("data-evidence", "video");
      expect(caption(happy)).toHaveTextContent("Full run");
      expect(screen.getByRole("group", { name: "Item 1 of 3" })).toBeInTheDocument();
      fireEvent.keyDown(window, { key: "ArrowRight" });
      expect(shown(happy)).toHaveAttribute("data-evidence", "image");
      expect(caption(happy)).toHaveTextContent("Rows listed");
      expect(screen.getByRole("group", { name: "Item 2 of 3" })).toBeInTheDocument();
      expect(screen.getByTestId("where")).toHaveTextContent(`${BASE}/s1-pass`);
      fireEvent.keyDown(window, { key: "ArrowLeft" });
      expect(caption(happy)).toHaveTextContent("Full run");
      fireEvent.keyDown(window, { key: "ArrowDown" });
      expect(screen.getByTestId("where")).toHaveTextContent(`${BASE}/s2-fail`);
      expect(await screen.findByRole("article", { name: "Empty result" })).toBeInTheDocument();
      fireEvent.keyDown(window, { key: "ArrowUp" });
      expect(screen.getByTestId("where")).toHaveTextContent(`${BASE}/s1-pass`);
      fireEvent.keyDown(window, { key: "j" });
      expect(screen.getByTestId("where")).toHaveTextContent(`${BASE}/s2-fail`);
      fireEvent.keyDown(window, { key: "k" });
      expect(screen.getByTestId("where")).toHaveTextContent(`${BASE}/s1-pass`);
    });

    it("shows one evidence item at a time, as large as the area allows: the video first, then the screenshot and the data file, no thumbnail strip", async () => {
      renderReview(BASE);
      const user = userEvent.setup();
      const happy = await screen.findByRole("article", { name: "Happy path" });
      expect(happy.querySelectorAll("[data-evidence]")).toHaveLength(1);
      expect(within(happy).queryByRole("list", { name: "Evidence thumbnails" })).toBeNull();
      expect(shown(happy)).toHaveAttribute("data-evidence", "video");
      await user.click(toolbar().getByRole("button", { name: "Next item" }));
      expect(shown(happy)).toHaveAttribute("data-evidence", "image");
      expect(within(happy).getByRole("link", { name: "Open original" })).toBeInTheDocument();
      await user.click(toolbar().getByRole("button", { name: "Next item" }));
      expect(shown(happy)).toHaveAttribute("data-evidence", "data");
      expect(await within(happy).findByText(/"rows": 3/)).toBeInTheDocument();
      expect(toolbar().getByRole("button", { name: "Next item" })).toBeDisabled();
    });

    it("comments on a single screenshot from the toolbar: the composer's target picker stores a run-file comment with the picked kind", async () => {
      const api = renderReview(BASE);
      const user = userEvent.setup();
      const happy = await screen.findByRole("article", { name: "Happy path" });
      await user.click(toolbar().getByRole("button", { name: "Next item" }));
      await user.click(toolbar().getByRole("button", { name: /^Comment/ }));
      const aside = within(screen.getByRole("complementary", { name: "Comments on Happy path" }));
      await user.click(aside.getByRole("button", { name: "Rows listed" }));
      await user.click(aside.getByRole("button", { name: "Incorrect" }));
      await user.type(aside.getByRole("textbox", { name: "Comment on Rows listed" }), "Row 3 is missing");
      await user.click(aside.getByRole("button", { name: "Comment" }));
      await waitFor(() => expect(api.puts.at(-1)?.review.comments.length ?? 0).toBeGreaterThan(0));
      expect(api.puts.at(-1)?.review.comments[0]).toMatchObject({
        target: { kind: "run-file", ref: SHOT },
        body: "Row 3 is missing",
        kind: "incorrect",
      });
      // It is listed under the file's own heading, and the composer closed again.
      expect(await within(happy).findByText("Row 3 is missing")).toBeInTheDocument();
      expect(within(happy).getByRole("heading", { name: "On Rows listed" })).toBeInTheDocument();
    });

    it("has one filter: the rail's unreviewed-only switch keeps the rail, the stepper and Grid to scenarios without a verdict, and lives in the URL", async () => {
      const s1 = testRunDetailFixture.scenarios[0]!;
      const stored = reviewFixture({ files: { [s1.id]: { verdict: "approved", fingerprint: s1.fingerprint, viewed: true } } });
      renderReview(`${BASE}/s2-fail`, testRunDetailFixture, reviewResponseFixture(stored));
      const user = userEvent.setup();
      await screen.findByRole("article", { name: "Empty result" });
      await user.click(within(rail()).getByRole("button", { name: /Unreviewed only/ }));
      await waitFor(() => expect(screen.getByTestId("where")).toHaveTextContent("unreviewed=1"));
      expect(within(sidebar()).getAllByRole("button").map((row) => row.getAttribute("data-scenario"))).toEqual(["s2-fail", "s3-gap"]);
      expect(screen.getByRole("group", { name: "Scenario 1 of 2" })).toBeInTheDocument();

      await user.click(toolbar().getByRole("button", { name: "Grid" }));
      const grid = await screen.findByRole("list", { name: "All scenarios" });
      expect(within(grid).getAllByRole("listitem").map((tile) => tile.getAttribute("data-scenario"))).toEqual(["s2-fail", "s3-gap"]);
      expect(within(rail()).getByRole("button", { name: /Unreviewed only/ })).toHaveAttribute("aria-pressed", "true");
    });

    it("a screenshot comment marks the scenario commented, shows its count in the rail and stays on it", async () => {
      const stored = reviewFixture({ comments: [commentFixture("c1", { kind: "run-file", ref: SHOT }, "Cut off")] });
      renderReview(`${BASE}/s1-pass`, testRunDetailFixture, reviewResponseFixture(stored));
      await screen.findByRole("article", { name: "Happy path" });
      const row = within(sidebar()).getByRole("button", { name: /Happy path/ });
      expect(within(row).getByLabelText("1 open comment")).toBeInTheDocument();
      expect(row).toHaveAttribute("data-verdict", "commented");
      expect(screen.getByRole("group", { name: "Scenario 1 of 3" })).toBeInTheDocument();
    });

    it("comments on a data file the same way", async () => {
      const api = renderReview(BASE);
      const user = userEvent.setup();
      await screen.findByRole("article", { name: "Happy path" });
      await user.click(toolbar().getByRole("button", { name: "Next item" }));
      await user.click(toolbar().getByRole("button", { name: "Next item" }));
      await user.click(toolbar().getByRole("button", { name: /^Comment/ }));
      const aside = within(screen.getByRole("complementary", { name: "Comments on Happy path" }));
      await user.click(aside.getByRole("button", { name: "Output" }));
      await user.click(aside.getByRole("button", { name: "Not clear" }));
      await user.type(aside.getByRole("textbox", { name: "Comment on Output" }), "What is ok?");
      await user.click(aside.getByRole("button", { name: "Comment" }));
      await waitFor(() => expect(api.puts.at(-1)?.review.comments.length ?? 0).toBeGreaterThan(0));
      expect(api.puts.at(-1)?.review.comments[0]).toMatchObject({
        target: {
          kind: "run-file",
          ref: "run:scenarios/s1-pass/data/out.json",
        },
        kind: "not-clear",
      });
    });

    it("has no raw screenshot toggle", async () => {
      renderReview(BASE);
      const happy = await screen.findByRole("article", { name: "Happy path" });
      expect(within(happy).queryByText(/raw/i)).toBeNull();
    });
  });

  describe("like the Files page, with scenarios", () => {
    const [S1, S2, S3] = testRunDetailFixture.scenarios;
    if (!S1 || !S2 || !S3) throw new Error("fixture too small");
    const approvedWith = (...scenarios: typeof testRunDetailFixture.scenarios) =>
      Object.fromEntries(
        scenarios.map((entry) => [entry.id, { verdict: "approved" as const, fingerprint: entry.fingerprint, viewed: true }]),
      );

    it("renders the first scenario in Full: one compact header row, the verdict buttons, the stepper and the one Comment button in the toolbar", async () => {
      renderReview(BASE);
      const card = await screen.findByRole("article", { name: "Happy path" });
      const header = card.querySelector('[data-slot="scenario-header"]');
      expect(header).toHaveTextContent("Happy path");
      expect(within(card).getByText("Pass")).toBeInTheDocument();
      expect(within(card).getByRole("button", { name: "Approve" })).toBeInTheDocument();
      expect(within(card).getByRole("button", { name: "Reject" })).toBeInTheDocument();
      expect(toolbar().getByRole("button", { name: /^Comment/ })).toBeInTheDocument();
      expect(screen.getByRole("group", { name: "Scenario 1 of 3" })).toBeInTheDocument();
      expect(screen.getByRole("button", { name: "Previous scenario" })).toBeDisabled();
      // No permanent comments column.
      expect(within(card).queryByRole("complementary")).toBeNull();
    });

    it("moves between scenarios with ↓, ↑ and J / K, marks them viewed, and the nav buttons step too", async () => {
      const api = renderReview(BASE);
      await screen.findByRole("article", { name: "Happy path" });
      fireEvent.keyDown(window, { key: "ArrowDown" });
      expect(await screen.findByRole("group", { name: "Scenario 2 of 3" })).toBeInTheDocument();
      expect(await screen.findByRole("article", { name: "Empty result" })).toBeInTheDocument();
      fireEvent.keyDown(window, { key: "k" });
      expect(await screen.findByRole("group", { name: "Scenario 1 of 3" })).toBeInTheDocument();
      fireEvent.keyDown(window, { key: "j" });
      expect(await screen.findByRole("group", { name: "Scenario 2 of 3" })).toBeInTheDocument();
      fireEvent.click(screen.getByRole("button", { name: "Next scenario" }));
      expect(await screen.findByRole("group", { name: "Scenario 3 of 3" })).toBeInTheDocument();
      expect(screen.getByRole("button", { name: "Next scenario" })).toBeDisabled();
      await waitFor(() => expect(api.puts.at(-1)?.review.files["s2-fail"]?.viewed).toBe(true), { timeout: 1500 });
    });

    it("opens the review's current scenario when the URL names none, the URL's scenario otherwise", async () => {
      const stored = reviewFixture({ ui: { mode: "swipe", currentFile: "s2-fail", section: "files" } });
      renderReview(BASE, testRunDetailFixture, reviewResponseFixture(stored));
      expect(await screen.findByRole("group", { name: "Scenario 2 of 3" })).toBeInTheDocument();
      await waitFor(() => expect(screen.getByTestId("where")).toHaveTextContent(`${BASE}/s2-fail`));
    });

    it("opens on the next unreviewed scenario when the current one is already approved", async () => {
      const stored = reviewFixture({
        ui: { mode: "swipe", currentFile: "s3-gap", section: "files" },
        files: approvedWith(S1, S3),
      });
      renderReview(BASE, testRunDetailFixture, reviewResponseFixture(stored));
      expect(await screen.findByRole("group", { name: "Scenario 2 of 3" })).toBeInTheDocument();
    });

    it("a URL that names a scenario wins over the review's current one and updates it", async () => {
      const stored = reviewFixture({ ui: { mode: "swipe", currentFile: "s2-fail", section: "files" } });
      const api = renderReview(`${BASE}/s3-gap`, testRunDetailFixture, reviewResponseFixture(stored));
      expect(await screen.findByRole("group", { name: "Scenario 3 of 3" })).toBeInTheDocument();
      await waitFor(() => expect(api.puts.at(-1)?.review.ui.currentFile).toBe("s3-gap"), { timeout: 1500 });
    });

    it("approve makes the next scenario current, pins the fingerprint and follows in the URL", async () => {
      const api = renderReview(BASE);
      const card = await screen.findByRole("article", { name: "Happy path" });
      await userEvent.setup().click(within(card).getByRole("button", { name: "Approve" }));
      expect(await screen.findByRole("group", { name: "Scenario 2 of 3" })).toBeInTheDocument();
      await waitFor(() => expect(api.puts.some((put) => put.review.files["s1-pass"]?.verdict === "approved")).toBe(true));
      const saved = api.puts.find((put) => put.review.files["s1-pass"]?.verdict === "approved");
      expect(saved?.review.ui.currentFile).toBe("s2-fail");
      expect(saved?.review.files["s1-pass"]?.fingerprint).toBe(S1.fingerprint);
      await waitFor(() => expect(screen.getByTestId("where")).toHaveTextContent(`${BASE}/s2-fail`));
    });

    it("announces a verdict with one Undo toast that restores the scenario; Z undoes too", async () => {
      const { toast } = await import("sonner");
      const api = renderReview(BASE);
      const card = await screen.findByRole("article", { name: "Happy path" });
      await userEvent.setup().click(within(card).getByRole("button", { name: "Approve" }));
      expect(await screen.findByRole("group", { name: "Scenario 2 of 3" })).toBeInTheDocument();
      expect(toast).toHaveBeenLastCalledWith("Approved Happy path", expect.objectContaining({ id: "verdict-undo", action: expect.objectContaining({ label: "Undo" }) }));
      const action = vi.mocked(toast).mock.lastCall?.[1]?.action;
      if (action === undefined || action === null || typeof action !== "object" || !("onClick" in action)) throw new Error("the toast has no Undo action");
      act(() => action.onClick(new MouseEvent("click") as never));
      expect(await screen.findByRole("group", { name: "Scenario 1 of 3" })).toBeInTheDocument();
      expect(screen.getByRole("article", { name: "Happy path" })).toHaveAttribute("data-verdict", "none");
      await waitFor(() => expect(api.puts.at(-1)?.review.files["s1-pass"]?.verdict ?? "none").toBe("none"));

      fireEvent.keyDown(window, { key: "a" });
      await screen.findByRole("article", { name: "Empty result" });
      fireEvent.keyDown(window, { key: "z", metaKey: false });
      expect(await screen.findByRole("article", { name: "Happy path" })).toHaveAttribute("data-verdict", "none");
      fireEvent.keyDown(window, { key: "z" });
      expect(screen.getByRole("article", { name: "Happy path" })).toBeInTheDocument();
    });

    it("does not fire a verdict for keys typed into a field", async () => {
      renderReview(BASE);
      const card = await screen.findByRole("article", { name: "Happy path" });
      const field = document.createElement("textarea");
      document.body.append(field);
      fireEvent.keyDown(field, { key: "a" });
      field.remove();
      expect(card).toHaveAttribute("data-verdict", "none");
    });

    it("X starts a reject: the box is focused, an empty submit is blocked, ⌘+Enter stores the reject and advances", async () => {
      const api = renderReview(BASE);
      await screen.findByRole("article", { name: "Happy path" });
      fireEvent.keyDown(window, { key: "x" });
      const box = await screen.findByRole("textbox", { name: "Why reject Happy path?" });
      await waitFor(() => expect(box).toHaveFocus());
      const submit = screen.getByRole("button", { name: "Comment & Reject" });
      expect(submit).toBeDisabled();
      await userEvent.setup().type(box, "Wrong total");
      fireEvent.keyDown(box, { key: "Enter", metaKey: true });
      expect(await screen.findByRole("group", { name: "Scenario 2 of 3" })).toBeInTheDocument();
      await waitFor(() => expect(api.puts.some((put) => put.review.files["s1-pass"]?.verdict === "rejected")).toBe(true));
      const saved = api.puts.find((put) => put.review.files["s1-pass"]?.verdict === "rejected");
      expect(saved?.review.comments[0]).toMatchObject({ target: { kind: "scenario", ref: "s1-pass" }, body: "Wrong total" });
      expect(saved?.review.files["s1-pass"]?.fingerprint).toBe(S1.fingerprint);
    });

    it("Esc cancels a pending reject, and a second X does too", async () => {
      renderReview(BASE);
      await screen.findByRole("article", { name: "Happy path" });
      fireEvent.keyDown(window, { key: "x" });
      const box = await screen.findByRole("textbox", { name: "Why reject Happy path?" });
      fireEvent.keyDown(box, { key: "Escape" });
      expect(await screen.findByRole("textbox", { name: "Comment on Happy path" })).toBeInTheDocument();
      fireEvent.keyDown(window, { key: "r" });
      await screen.findByRole("textbox", { name: "Why reject Happy path?" });
      fireEvent.keyDown(window, { key: "Escape" });
      expect(await screen.findByRole("textbox", { name: "Comment on Happy path" })).toBeInTheDocument();
      fireEvent.keyDown(window, { key: "x" });
      await screen.findByRole("textbox", { name: "Why reject Happy path?" });
      fireEvent.keyDown(window, { key: "x" });
      expect(await screen.findByRole("textbox", { name: "Comment on Happy path" })).toBeInTheDocument();
      expect(screen.getByRole("group", { name: "Scenario 1 of 3" })).toBeInTheDocument();
    });

    it("C opens the card's comment box", async () => {
      renderReview(BASE);
      const card = await screen.findByRole("article", { name: "Happy path" });
      fireEvent.keyDown(window, { key: "c" });
      const box = await within(card).findByRole("textbox", { name: "Comment on Happy path" });
      await waitFor(() => expect(box).toHaveFocus());
    });

    it("sends the typed draft with the verdict, and a reject with a draft is final", async () => {
      const api = renderReview(BASE);
      const card = await screen.findByRole("article", { name: "Happy path" });
      const user = userEvent.setup();
      await user.click(toolbar().getByRole("button", { name: /^Comment/ }));
      await user.type(within(card).getByRole("textbox", { name: "Comment on Happy path" }), "Looks off");
      expect(within(card).getByText("Sent with the verdict.")).toBeInTheDocument();
      await user.click(within(card).getByRole("button", { name: "Reject" }));
      expect(await screen.findByRole("group", { name: "Scenario 2 of 3" })).toBeInTheDocument();
      await waitFor(() => expect(api.puts.some((put) => put.review.files["s1-pass"]?.verdict === "rejected")).toBe(true));
      expect(api.puts.at(-1)?.review.comments[0]).toMatchObject({ target: { kind: "scenario", ref: "s1-pass" }, body: "Looks off" });
    });

    it("brings a scenario approved on an older fingerprint back, flagged as updated", async () => {
      const stale = {
        "s1-pass": { verdict: "approved" as const, fingerprint: fp("scenario:s1-pass:v1"), viewed: true },
        "s2-fail": { verdict: "approved" as const, fingerprint: fp("scenario:s2-fail:v1"), viewed: true },
      };
      renderReview(`${BASE}/s1-pass`, withChangedScenario(testRunDetailFixture, "s2-fail"), reviewResponseFixture(reviewFixture({ files: stale })));
      const first = await screen.findByRole("article", { name: "Happy path" });
      expect(first).toHaveAttribute("data-verdict", "approved");
      fireEvent.keyDown(window, { key: "ArrowDown" });
      const second = await screen.findByRole("article", { name: "Empty result" });
      expect(within(second).getByText("Updated")).toBeInTheDocument();
      expect(second).toHaveAttribute("data-verdict", "none");
    });

    describe("when the last scenario gets reviewed", () => {
      const allButFirst = approvedWith(S2, S3);
      const panel = () => screen.findByRole("heading", { level: 2, name: "Review complete" });

      it("shows the end panel with the Send button over the blurred view; the verdict keys are off and a step leaves it", async () => {
        const api = renderReview(BASE, testRunDetailFixture, reviewResponseFixture(reviewFixture({ files: allButFirst })));
        const card = await screen.findByRole("article", { name: "Happy path" });
        await userEvent.setup().click(within(card).getByRole("button", { name: "Approve" }));
        expect(await panel()).toBeInTheDocument();
        const send = within(screen.getByRole("region", { name: "Review complete" })).getByRole("button", { name: "Send" });
        fireEvent.click(send);
        expect(await screen.findByRole("dialog", { name: "Send review" })).toBeInTheDocument();
        fireEvent.click(screen.getByRole("button", { name: "Close" }));
        await waitFor(() => expect(screen.queryByRole("dialog", { name: "Send review" })).toBeNull());
        expect(screen.queryByRole("article", { name: "Happy path" })).not.toBeInTheDocument();
        expect(screen.getByRole("article", { name: "Happy path", hidden: true })).toHaveAttribute("data-verdict", "approved");

        fireEvent.keyDown(window, { key: "x" });
        expect(screen.queryByRole("textbox", { name: /Why reject/, hidden: true })).not.toBeInTheDocument();
        fireEvent.keyDown(window, { key: "a" });
        await waitFor(() => expect(api.puts.some((put) => put.review.files["s1-pass"]?.verdict === "approved")).toBe(true));
        expect(api.puts.at(-1)?.review.files["s1-pass"]?.verdict).toBe("approved");

        fireEvent.keyDown(window, { key: "ArrowUp" });
        await waitFor(() => expect(screen.queryByRole("heading", { level: 2, name: "Review complete" })).not.toBeInTheDocument());
        expect(screen.getByRole("article", { name: "Happy path" })).toBeInTheDocument();
      });

      it("Back returns to the current scenario, and a scenario picked in the rail leaves the panel", async () => {
        renderReview(BASE, testRunDetailFixture, reviewResponseFixture(reviewFixture({ files: allButFirst })));
        const card = await screen.findByRole("article", { name: "Happy path" });
        fireEvent.click(within(card).getByRole("button", { name: "Approve" }));
        await panel();
        fireEvent.click(screen.getByRole("button", { name: "Back to scenarios" }));
        await waitFor(() => expect(screen.queryByRole("heading", { level: 2, name: "Review complete" })).not.toBeInTheDocument());
        expect(screen.getByRole("article", { name: "Happy path" })).toBeInTheDocument();

        // Clear and approve again to reach the end, then pick another scenario from the rail.
        fireEvent.keyDown(window, { key: "a" });
        fireEvent.keyDown(window, { key: "a" });
        await panel();
        fireEvent.click(within(sidebar()).getByRole("button", { name: /Empty result/ }));
        await waitFor(() => expect(screen.queryByRole("heading", { level: 2, name: "Review complete" })).not.toBeInTheDocument());
        expect(await screen.findByRole("group", { name: "Scenario 2 of 3" })).toBeInTheDocument();
      });

      it("shows the end panel over the grid too", async () => {
        renderReview(`${BASE}?mode=grid`, testRunDetailFixture, reviewResponseFixture(reviewFixture({ files: allButFirst })));
        await screen.findByRole("list", { name: "All scenarios" });
        const tile = screen.getByRole("button", { name: "Happy path" });
        tile.focus();
        fireEvent.keyDown(tile, { key: "a" });
        expect(await panel()).toBeInTheDocument();
        expect(screen.queryByRole("list", { name: "All scenarios" })).not.toBeInTheDocument();
        expect(screen.getByRole("list", { name: "All scenarios", hidden: true })).toBeInTheDocument();
      });
    });

    describe("grid mode", () => {
      it("ignores the card keys, approves a focused tile with A, and a tile opens in Full", async () => {
        const api = renderReview(`${BASE}?mode=grid`);
        const grid = await screen.findByRole("list", { name: "All scenarios" });
        expect(grid.children).toHaveLength(3);
        expect(screen.queryByRole("article", { name: "Happy path" })).not.toBeInTheDocument();
        await waitFor(() => expect(api.puts.at(-1)?.review.ui.mode).toBe("grid"), { timeout: 1500 });

        fireEvent.keyDown(window, { key: "ArrowDown" });
        fireEvent.keyDown(window, { key: "a" });
        expect(grid.querySelector("[data-current]")).toHaveAttribute("data-scenario", "s1-pass");
        expect(api.puts.some((put) => put.review.files["s1-pass"]?.verdict === "approved")).toBe(false);

        const tile = screen.getByRole("button", { name: "Empty result" });
        tile.focus();
        fireEvent.keyDown(tile, { key: "a" });
        await waitFor(() => expect(api.puts.some((put) => put.review.files["s2-fail"]?.verdict === "approved")).toBe(true));
        expect(grid.querySelector('[data-scenario="s2-fail"]')).toHaveAttribute("data-verdict", "approved");
        expect(api.puts.find((put) => put.review.files["s2-fail"]?.verdict === "approved")?.review.files["s2-fail"]?.fingerprint).toBe(S2.fingerprint);

        fireEvent.click(screen.getByRole("button", { name: "Export" }));
        expect(await screen.findByRole("article", { name: "Export" })).toBeInTheDocument();
        expect(screen.getByTestId("where")).toHaveTextContent(`${BASE}/s3-gap`);
        expect(screen.getByTestId("where")).not.toHaveTextContent("mode=");
      });

      it("keeps only the unreviewed tiles with the rail's switch, and the quick button approves", async () => {
        const stored = reviewFixture({ files: approvedWith(S1) });
        const api = renderReview(`${BASE}?mode=grid`, testRunDetailFixture, reviewResponseFixture(stored));
        const grid = await screen.findByRole("list", { name: "All scenarios" });
        expect(grid.children).toHaveLength(3);
        fireEvent.click(within(rail()).getByRole("button", { name: /Unreviewed only/ }));
        await waitFor(() => expect(grid.children).toHaveLength(2));
        expect(screen.queryByRole("button", { name: "Approve Happy path" })).not.toBeInTheDocument();
        fireEvent.click(screen.getByRole("button", { name: "Approve Export" }));
        await waitFor(() => expect(api.puts.some((put) => put.review.files["s3-gap"]?.verdict === "approved")).toBe(true));
      });

      it("a scenario with only a comment is commented, not unreviewed", async () => {
        const stored = reviewFixture({
          comments: [{ id: "c1", target: { kind: "scenario", ref: "s2-fail" }, body: "Hm", timestampSec: null, createdAt: "2026-10-21T12:00:00.000Z", updatedAt: null, sentAt: null, resolvedAt: null, reopenedAt: null }],
          nextCommentId: 2,
        });
        renderReview(`${BASE}?mode=grid`, testRunDetailFixture, reviewResponseFixture(stored));
        const grid = await screen.findByRole("list", { name: "All scenarios" });
        const tile = grid.querySelector('[data-scenario="s2-fail"]') as HTMLElement;
        expect(within(tile).getByText("Commented")).toBeInTheDocument();
        expect(within(tile).getByTitle("1 open comment")).toBeInTheDocument();
      });
    });

    describe("the mode param", () => {
      it("keeps the scenario when the switch flips, reads anything but grid as Full, and saves the mode", async () => {
        const api = renderReview(`${BASE}/s2-fail?mode=scroll`);
        await screen.findByRole("article", { name: "Empty result" });
        expect(toolbar().getByRole("button", { name: "Full" })).toHaveAttribute("aria-pressed", "true");
        await waitFor(() => expect(api.puts.at(-1)?.review.ui.mode).toBe("swipe"), { timeout: 1500 });
        await userEvent.setup().click(toolbar().getByRole("button", { name: "Grid" }));
        await screen.findByRole("list", { name: "All scenarios" });
        expect(screen.getByTestId("where")).toHaveTextContent(`${BASE}/s2-fail?mode=grid`);
        await waitFor(() => expect(api.puts.at(-1)?.review.ui.mode).toBe("grid"), { timeout: 1500 });
      });

      it("G flips between Grid and Full, F goes to Full", async () => {
        renderReview(`${BASE}/s2-fail`);
        await screen.findByRole("article", { name: "Empty result" });
        fireEvent.keyDown(window, { key: "g" });
        await screen.findByRole("list", { name: "All scenarios" });
        expect(screen.getByTestId("where")).toHaveTextContent(`${BASE}/s2-fail?mode=grid`);
        fireEvent.keyDown(window, { key: "g" });
        expect(await screen.findByRole("article", { name: "Empty result" })).toBeInTheDocument();
        expect(screen.getByTestId("where")).not.toHaveTextContent("mode=");
        fireEvent.keyDown(window, { key: "g" });
        await screen.findByRole("list", { name: "All scenarios" });
        fireEvent.keyDown(window, { key: "f" });
        expect(await screen.findByRole("article", { name: "Empty result" })).toBeInTheDocument();
      });

      it("has no tab strip and no mode toggle in the bar: the page is Review", async () => {
        renderReview(BASE);
        await screen.findByRole("article", { name: "Happy path" });
        const bar = screen.getAllByRole("banner")[0]!;
        expect(within(bar).queryByRole("navigation", { name: "Sections" })).toBeNull();
        expect(within(bar).queryByRole("group", { name: "Review mode" })).toBeNull();
        expect(within(bar).getByRole("button", { name: /Run details/ })).toBeInTheDocument();
        expect(within(bar).getByRole("button", { name: /^Send/ })).toBeInTheDocument();
      });
    });

    it("an index route with no scenarios shows an empty state", async () => {
      renderReview(BASE, { ...testRunDetailFixture, scenarios: [] });
      expect(await screen.findByText("No scenarios")).toBeInTheDocument();
    });
  });
});

describe("Test run review: before / after", () => {
  const cap = (name: string) => `run:scenarios/s1-pass/captures/${name}.png`;
  const paired: TestRunDetail = {
    ...testRunDetailFixture,
    index: { ...testRunDetailFixture.index, mode: "fix", base: "master", branch: "QI-501" },
    scenarios: testRunDetailFixture.scenarios.map((entry) =>
      entry.id === "s1-pass"
        ? {
            ...entry,
            steps: [
              { label: "Open", result: "pass", before: { image: cap("open-before"), caption: "broken" }, after: { image: cap("open-after") } },
              { label: "Export", after: { image: cap("export-after") } },
              { label: "Legacy", before: { image: cap("legacy-before") } },
              { label: "Reload", before: { video: "run:v/b.mp4" }, after: { video: "run:v/a.mp4" } },
            ],
          }
        : entry,
    ),
  };

  beforeAll(() => {
    MotionGlobalConfig.skipAnimations = true;
  });

  beforeEach(() => {
    window.localStorage.clear();
  });

  it("shows the first step's pair side by side with the mode's words, the checkout names and the mode chip", async () => {
    renderReview(`${BASE}/s1-pass`, paired);
    const article = await screen.findByRole("article", { name: "Happy path" });
    expect(article.querySelector('[data-compare="side"]')).not.toBeNull();
    const labels = [...article.querySelectorAll('[data-slot="compare-label"]')].map((node) => node.textContent);
    expect(labels).toEqual(["Before: reproducesmaster", "After: fixedQI-501"]);
    expect(within(article).getAllByRole("img").map((img) => img.getAttribute("src"))).toEqual([
      expect.stringContaining("open-before.png"),
      expect.stringContaining("open-after.png"),
    ]);
    expect(caption(article)).toHaveTextContent("Step 1OpenPassbroken");
    expect(within(caption(article)!).getByText("Pass")).toBeInTheDocument();
    expect(document.querySelector('[data-slot="run-mode"]')).toHaveTextContent("Fix");
    expect(toolbar().getByRole("button", { name: /Side by side/ })).toHaveAttribute("aria-pressed", "true");
  });

  it("keys 1, 2 and 3 pick the layout, B flips the blink image instead of hiding the sidebar, and the choice is remembered", async () => {
    renderReview(`${BASE}/s1-pass`, paired);
    const article = await screen.findByRole("article", { name: "Happy path" });
    fireEvent.keyDown(window, { key: "2" });
    expect(article.querySelector('[data-compare="wipe"]')).not.toBeNull();
    expect(within(article).getByRole("slider", { name: "Wipe position" })).toHaveAttribute("aria-valuenow", "50");
    fireEvent.keyDown(within(article).getByRole("slider"), { key: "ArrowLeft" });
    expect(within(article).getByRole("slider")).toHaveAttribute("aria-valuenow", "45");
    fireEvent.keyDown(window, { key: "3" });
    const blink = () => article.querySelector<HTMLElement>('[data-compare="blink"]');
    expect(blink()).toHaveAttribute("data-showing", "before");
    const sidebarOpen = () => document.querySelector("[data-state]")?.getAttribute("data-state");
    const before = sidebarOpen();
    fireEvent.keyDown(window, { key: "b" });
    expect(blink()).toHaveAttribute("data-showing", "after");
    expect(within(article).getByRole("img")).toHaveAttribute("src", expect.stringContaining("open-after.png"));
    fireEvent.keyDown(window, { key: "B" });
    expect(blink()).toHaveAttribute("data-showing", "before");
    expect(sidebarOpen()).toBe(before);
    expect(window.localStorage.getItem("scout:compare-mode")).toBe("blink");
    fireEvent.keyDown(window, { key: "1" });
    expect(article.querySelector('[data-compare="side"]')).not.toBeNull();
    expect(window.localStorage.getItem("scout:compare-mode")).toBe("side");
  });

  it("starts in the remembered layout", async () => {
    window.localStorage.setItem("scout:compare-mode", "wipe");
    renderReview(`${BASE}/s1-pass`, paired);
    const article = await screen.findByRole("article", { name: "Happy path" });
    expect(article.querySelector('[data-compare="wipe"]')).not.toBeNull();
    expect(toolbar().getByRole("button", { name: /Wipe/ })).toHaveAttribute("aria-pressed", "true");
  });

  it("shows a lone side at full size with a chip, no empty pane, and Wipe / Blink are off there", async () => {
    renderReview(`${BASE}/s1-pass`, paired);
    const article = await screen.findByRole("article", { name: "Happy path" });
    fireEvent.keyDown(window, { key: "ArrowRight" });
    const single = article.querySelector('[data-compare="single"]');
    expect(single).toHaveAttribute("data-side", "after");
    expect(within(article).getByText("New on branch")).toBeInTheDocument();
    expect(article.querySelectorAll('[data-slot="compare-label"]')).toHaveLength(1);
    expect(toolbar().getByRole("button", { name: /Wipe/ })).toBeDisabled();
    fireEvent.keyDown(window, { key: "2" });
    expect(article.querySelector('[data-compare="wipe"]')).toBeNull();
    fireEvent.keyDown(window, { key: "ArrowRight" });
    expect(article.querySelector('[data-compare="single"]')).toHaveAttribute("data-side", "before");
    expect(within(article).getByText("Before only")).toBeInTheDocument();
  });

  it("steps through pairs, then the flat evidence, and a video pair offers only side by side", async () => {
    renderReview(`${BASE}/s1-pass`, paired);
    const article = await screen.findByRole("article", { name: "Happy path" });
    fireEvent.keyDown(window, { key: "ArrowRight" });
    fireEvent.keyDown(window, { key: "ArrowRight" });
    fireEvent.keyDown(window, { key: "ArrowRight" });
    expect(article.querySelector('[data-compare="video"]')).not.toBeNull();
    expect(toolbar().getByRole("button", { name: /Blink/ })).toBeDisabled();
    fireEvent.keyDown(window, { key: "ArrowRight" });
    expect(article.querySelector("[data-compare]")).toBeNull();
    expect(shown(article)).not.toBeNull();
    expect(toolbar().queryByRole("group", { name: "Compare mode" })).toBeNull();
  });

  it("Grid shows a split thumbnail with a B/A mark for a scenario with a pair", async () => {
    renderReview(`${BASE}?mode=grid`, paired);
    const list = await screen.findByRole("list", { name: "All scenarios" });
    const tile = list.querySelector('[data-scenario="s1-pass"]')!;
    const split = tile.querySelector('[data-slot="split-thumb"]');
    expect(split).not.toBeNull();
    expect(split).toHaveTextContent("B/A");
    expect(tile.querySelectorAll('[data-slot="split-thumb"] img')).toHaveLength(2);
    expect(list.querySelector('[data-scenario="s2-fail"] [data-slot="split-thumb"]')).toBeNull();
  });

  it("a run without a mode or captures looks as before: no compare switch and no mode chip", async () => {
    renderReview(`${BASE}/s1-pass`);
    const article = await screen.findByRole("article", { name: "Happy path" });
    expect(article.querySelector("[data-compare]")).toBeNull();
    expect(toolbar().queryByRole("group", { name: "Compare mode" })).toBeNull();
    expect(document.querySelector('[data-slot="run-mode"]')).toBeNull();
  });
});
