import type { SessionDetail } from "@scout/shared";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { Fragment } from "react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router";
import { describe, expect, it } from "vitest";
import { SessionContext } from "@/lib/session-context";
import { ReviewProvider } from "@/state/ReviewProvider";
import {
  reviewResponseFixture,
  SESSION_ID,
  sessionDetailFixture,
  testRunDetailFixture,
} from "@/test/fixtures";
import { mockReviewApi } from "@/test/mock-api";
import { SendProvider } from "@/components/send/SendProvider";
import { ShellConfigProvider } from "./ShellConfigProvider";
import { SessionHotkeys } from "./SessionHotkeys";
import { SidebarProvider } from "./SidebarProvider";

function Where() {
  const { pathname, search } = useLocation();
  return (
    <>
      <output data-testid="where">{pathname}</output>
      <output data-testid="search">{search}</output>
    </>
  );
}

/** The Review page's hotkeys read the review, so a test run is rendered inside a real provider (on a mocked API). */
async function renderHotkeys(
  kind: "code-review" | "test-run",
  path: string,
  pages: ("gaps" | "data-setup" | "logs")[] = [],
  codeReviewDetail: SessionDetail = sessionDetailFixture,
) {
  const Send = kind === "test-run" ? Fragment : SendProvider;
  const detail =
    kind === "test-run"
      ? {
          ...testRunDetailFixture,
          index: { ...testRunDetailFixture.index, pages },
        }
      : codeReviewDetail;
  mockReviewApi(reviewResponseFixture());
  render(
    <MemoryRouter initialEntries={[path]}>
      <SessionContext.Provider
        value={{ sessionId: SESSION_ID, detail, reload: () => {} }}
      >
        <ShellConfigProvider kind={kind}>
          <ReviewProvider>
            <SidebarProvider>
              <Routes>
                <Route
                  path="*"
                  element={
                    <Send>
                      <SessionHotkeys onToggleHelp={() => {}} />
                      <Where />
                    </Send>
                  }
                />
              </Routes>
            </SidebarProvider>
          </ReviewProvider>
        </ShellConfigProvider>
      </SessionContext.Provider>
    </MemoryRouter>,
  );
  await screen.findByTestId("where");
}

const where = () => screen.getByTestId("where").textContent;

describe("SessionHotkeys", () => {
  it("jumps to the code review sections by number: Spec, Changes, Evidence", async () => {
    await renderHotkeys("code-review", `/s/${SESSION_ID}/spec`);
    for (const [key, section] of [["2", "files"], ["3", "evidence"], ["1", "spec"]] as const) {
      fireEvent.keyDown(window, { key });
      expect(where()).toBe(`/s/${SESSION_ID}/${section}`);
    }
  });

  it("4 opens the Send sheet over the page and closes it again, without leaving the page", async () => {
    await renderHotkeys("code-review", `/s/${SESSION_ID}/files`);
    const search = () => screen.getByTestId("search").textContent;
    fireEvent.keyDown(window, { key: "4" });
    expect(where()).toBe(`/s/${SESSION_ID}/files`);
    expect(search()).toBe("?send=1");
    fireEvent.keyDown(window, { key: "4" });
    expect(search()).toBe("");
  });

  it("S opens and closes the Send sheet on every view, the Diagram included, while D, G and F choose the views on Changes", async () => {
    await renderHotkeys("code-review", `/s/${SESSION_ID}/files?mode=diagram`);
    const search = () => screen.getByTestId("search").textContent;
    fireEvent.keyDown(window, { key: "s" });
    expect(where()).toBe(`/s/${SESSION_ID}/files`);
    expect(new URLSearchParams(search() ?? "").get("send")).toBe("1");
    expect(new URLSearchParams(search() ?? "").get("mode")).toBe("diagram");
    fireEvent.keyDown(window, { key: "S" });
    expect(search()).toBe("?mode=diagram");
    fireEvent.keyDown(window, { key: "g" });
    expect(search()).toBe("?mode=grid");
    fireEvent.keyDown(window, { key: "g" });
    expect(search()).toBe("?mode=swipe");
    fireEvent.keyDown(window, { key: "d" });
    expect(where()).toBe(`/s/${SESSION_ID}/files`);
    expect(search()).toBe("?mode=diagram");
    fireEvent.keyDown(window, { key: "f" });
    expect(search()).toBe("?mode=swipe");
    fireEvent.keyDown(window, { key: "d" });
    fireEvent.keyDown(window, { key: "F" });
    expect(search()).toBe("?mode=swipe");
  });

  it("S is not a view key any more, and the picked files' cards keep the view keys to themselves", async () => {
    await renderHotkeys("code-review", `/s/${SESSION_ID}/files/a.ts?mode=grid`);
    const search = () => screen.getByTestId("search").textContent;
    fireEvent.keyDown(window, { key: "s" });
    expect(new URLSearchParams(search() ?? "").get("mode")).toBe("grid");
    expect(new URLSearchParams(search() ?? "").get("send")).toBe("1");
    cleanup();
    await renderHotkeys("code-review", `/s/${SESSION_ID}/files?mode=diagram&file=a.ts&sel=k1`);
    for (const key of ["g", "d", "f"]) fireEvent.keyDown(window, { key });
    expect(search()).toBe("?mode=diagram&file=a.ts&sel=k1");
  });

  it("binds no section numbers and no mode keys on a test run: its page owns G and F", async () => {
    await renderHotkeys("test-run", `/t/${SESSION_ID}/review/s2-fail`);
    for (const key of ["1", "2", "3", "g", "s"]) fireEvent.keyDown(window, { key });
    expect(where()).toBe(`/t/${SESSION_ID}/review/s2-fail`);
    expect(screen.getByTestId("search").textContent).toBe("");
  });

  it("leaves G and F on Spec to the page: they neither navigate nor change the mode here", async () => {
    await renderHotkeys("code-review", `/s/${SESSION_ID}/spec`);
    for (const key of ["g", "f"]) fireEvent.keyDown(window, { key });
    expect(where()).toBe(`/s/${SESSION_ID}/spec`);
    expect(screen.getByTestId("search").textContent).toBe("");
  });
});
