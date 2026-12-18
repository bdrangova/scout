# Scout improvements plan (Dec 2026)

Source: personal notes plus an analysis of the QbDVision `pr-review` skill's review board (Daraz). Tasks are grouped into phases. Each one says what exists today, what to build, and how we know it's done. Every task must be reproduced in the running app, with a recording.

---

## Phase 0: Bugs (small, do first)

Status 2026-12-18: T1, T3 and T4 are done and checked in the app. T2 could not be reproduced (see below).

### T1. A comment on test-run evidence counts as reviewed, without moving on
- **Today:** a comment on an image or video should count the scenario as reviewed, but the scenario tile shows Viewed/Unreviewed from a separate "viewed" flag, so a commented scenario still reads as unreviewed. The code-review deck moves to the next card after a verdict with a comment, and the test-run path may do the same.
- **Build:**
  - A comment on any evidence of a scenario marks the scenario reviewed (tile, filter and progress all agree).
  - Commenting never jumps to the next scenario. Only an explicit verdict or the next key does that.
  - The run sidebar shows a comment count per scenario.
- **Done when:** commenting on a screenshot flips the tile to Reviewed, the screen stays on the same scenario, and the sidebar shows "1 comment". Cover all three with tests.
- **Files:** testrun/storyboard (ScenarioTile, ScenarioFull), RunRailSection, review/status.ts.

### T2. A changed file goes back to unapproved
- **Today:** this is designed to work: each verdict stores the file's fingerprint, and a mismatch resets it. Suspected holes:
  - Some approve paths (deck, grid, approve-all, Blueprint) store no fingerprint, so they never go stale.
  - The fingerprint may be scoped to a commit range.
  - The file watcher may miss edits made in worktrees.
- **Build:** reproduce first (approve, edit the file, watch). Fix each path that stores a missing fingerprint, and treat a missing fingerprint as stale rather than as forever-approved.
- **Done when:** editing an approved file from any approve path flips it back within a few seconds, with a toast.
- **2026-12-18:** works in the fixture app for a development session (approve a file, edit it on disk → back to unreviewed, marked updated) and for a test-run scenario (approve, change its screenshot → updated, not reviewed). Every approve path stores the fingerprint. Need the real case: which session kind and how the file changed.
- **2026-12-18 (development sessions):** checked every place that shows a verdict (cards, grid, file tree, Blueprint, Work card status): all go back to unapproved on a fingerprint mismatch. Nothing on the server rewrites verdicts. In the real QI-17500 session, all 40 approved files still match the live diff, so none changed after approval. Still not reproduced: needs a concrete session, file and the place it looked approved.

### T3. The back button returns to where you came from
- **Today:** the back button always goes to Work (or to the Inbox for PR reviews), whatever page you came from.
- **Build:** go back to the page you came from (work item, Inbox, Home). When there is no history (opened from a link), go to the Work page.
- **Files:** layout/BackButton.tsx.

### T4. A visual cue on unapproved agent replies
- **Today:** a proposed reply that I haven't accepted is already tracked, but it looks the same as an approved one.
- **Build:**
  - Give unapproved proposals a distinct colour, a left border and a "Needs your OK" chip.
  - Show a count of them on the comments tab and in the rail.
- **Files:** prcomments (PrReplyBox, PrCommentCard, PrStatusChip), lib/pr-replies.ts.

---

## Phase 1: Work dashboard

Status 2026-12-18: T5, T6 and T7 are built and checked in the fixture app. T2 is parked until there is a real case. Running-app chips on the work item's session cards were added later (not seen live: no fixture work item has a running app). Not done: the Clean up button for a merged worktree was not seen live (the fixtures have no worktree with a merged GitHub PR).

### T5. Running apps on work cards and session cards
- **Today:** the server already finds running dev servers per worktree, but only the worktree detail page shows the link.
- **Build:** a green "running · :3000" chip with an open link on work cards and session cards. Probe the list cheaply (cached, refreshed on focus), since the port scan is slow.
- **Files:** worktrees/running-apps.ts, work list route, WorkChips, SessionCards.

### T6. Merged work on the first dashboard
- **Today:** a "PR · merged" chip exists, but there is no merged section or filter. "Done" is a manual marker.
- **Build:**
  - A Merged group/filter on Work.
  - Fetch PR state for every session with a linked PR.
  - When a PR is merged, suggest "Mark done and clean up", which links to T7.

### T7. Clean disposal of a session and its worktree
- **Today:**
  - Archive and delete are separate steps.
  - Worktree delete refuses when there are uncommitted changes or live sessions, and it never deletes the branch.
  - There is no single action, and no "hand this to Claude" option.
- **Build:**
  - One "Dispose" action on a session or work card that archives the session, then removes the worktree. When merged, it also deletes the local branch; the GitHub branch is left alone.
  - Before acting, it shows what will go: uncommitted changes, branch, sessions.
  - When it can't finish cleanly (dirty tree, unpushed commits), it offers "Copy instructions for Claude": a ready prompt with the session id, the worktree path and the exact blockers. It also adds a matching `scout dispose <id>` command the agent can run.
- **Done when:** a merged worktree disposes in one click. A dirty one produces a clear prompt that, pasted into Claude, finishes the job.

---

## Phase 2: Agent listens (adapted from the pr-review board)

Status 2026-12-18: T8, T9 and T10 are built. Checked live on the fixture app: Explain clearer, Ask a question, and Send each woke a background `scout listen`, the answers showed inline with no reload, Send was blocked while a request was open, and the bar showed Listening / Working / Not listening. Differences from the plan:
- A Send also wakes the listener, so a listening agent applies sent feedback without anything being pasted.
- A rephrase is offered with a "Use this wording" button instead of replacing the comment automatically (only while the comment is unsent). Unit-tested, not tried live: the fixture comments were all sent.
- The actions are on review comments (diff, file, evidence, test-run comments). PR-review findings got their own version later: a reply box under each finding's suggested comment. A listening Claude (`/scout-pr-review --listen <id>`) answers in a thread there and can rewrite the suggestion, which goes in at once with Undo and needs approving again. No "Ask agent" buttons in PR reviews.
- The resume prompt is `/scout-apply-review <id> --listen`; only that skill learned the loop (it covers test runs too).

How the pr-review board does it:
- The page leaves requests on a small local server, and the agent runs a background "wait for next event" command that exits when something arrives.
- Claude Code wakes the agent when that command exits. The agent answers, writes the result back, and starts waiting again.
- The page shows whether the agent is listening, working or stopped, and offers a Resume button.
- Final steps stay blocked while any request is still being answered.

Scout already has the server, the store and live browser updates. What it lacks is the wake-up: today feedback reaches the agent only when I press Send and a headless run starts, or when I type something and a hook nudges.

### T8. Event queue and the "wait for next" command
- **Build:**
  - The server keeps a per-session queue of agent requests, saved with the session so a restart loses nothing.
  - A new `scout listen <id>` command waits until the next request (re-waiting through idle time and laptop sleep), prints it, and exits.
  - Answers go back through `scout resolve` (which already exists) or a new answer command.
  - Each request has an id and is acknowledged, so a lost wake-up is replayed.
- **Skill:** `scout-apply-review` and the feature-test skill learn the loop: run the listen command in the background, end the turn, handle the request, then listen again.
- **Done when:** a test sends a request, a background listen command returns it, and the answer shows in the page live.

### T9. Agent status in the page
- **Build:**
  - A header indicator showing listening, working or not listening, worked out from when the agent last waited and how long it has been busy.
  - When not listening, a "Copy resume prompt" button (no terminal automation).
  - This also fixes the two bugs in desktop-feedback-loop.md: Desktop sessions are always reported as CLI, and the hint says "send any message".

### T10. Live actions on comments
- **Build:**
  - On any comment (diff line, test-run evidence, PR finding): "Ask agent", "Explain clearer", "Rephrase".
  - Each one adds to the comment's thread and shows a spinner, and can be cancelled.
  - The agent's answer appears inline.
  - A rephrase replaces my draft only if I haven't approved it yet.
  - Send is blocked while any request is pending.
- **Done when:** clicking "Explain clearer" on a comment gets an inline answer from a listening agent, with no Send and no typing in the terminal.

---

## Phase 3: PR approve and comments (Scout next gen)

Status 2026-12-18: T11 and T12 are built. T13 (images) is not started, as planned.
- Tested against a fake GitHub only: one review with the inline comments and the verdict, and a second click posts nothing new. Lines outside the diff go as file comments, a line GitHub refuses is retried once as a file comment, and your own PR only allows Comment.
- Checked live on the fixture app up to the confirm dialog: verdict, summary, one tick per comment. Nothing was posted. Posting to a real PR is for you to try.
- T12 needs the PR's existing comments in the session: the PR-review skill now runs `scout pr-sync` before publishing. A match (same file and side, within 5 lines, similar wording, an open human thread) shows "already raised by @x" and posts as a reply in that thread, unless you untick that.
- The PR review's bar button and sheet are now "Post" / "Post review" instead of "Copy"; copying each comment still works. PR reviews no longer show the agent's "Ask agent" or listening status (nothing listens there).

### T11. Post a review to GitHub from Scout
- **Today:** PR export is copy-only, and send refuses PR sessions. The pr-review board posts one atomic GitHub review.
- **Build:**
  - In the PR session's Send step, choose Approve, Comment or Request changes, with an editable summary.
  - Approved proposals and my open comments post as inline comments in that one review. Comment is used automatically on my own PR.
  - Lines outside the diff become file-level comments, and the review is retried once if GitHub rejects a line.
  - Each posted comment is stamped so a re-run never double-posts.
  - A confirm dialog lists exactly what will post, with a tick per comment; only ticked comments post.
- **Done when:** a test PR gets one review with the inline comments and the chosen verdict, and a second click posts nothing new.
- **Files:** server/src/github (reuse the gh runner), send.ts, prreview/send UI.

### T12. Reply to existing PR threads
- **Build:**
  - When a finding matches an existing human comment (same file, nearby line, same claim), it posts as a reply in that thread instead of a new comment.
  - Show "already raised by X" on the card.
  - Reuse the existing pr-sync thread fetch.

### T13. Images on posted comments (later)
- **Build:** attach evidence screenshots to posted comments through an upload route, reusing the pr-review approach of uploading through the browser. A missing image never blocks posting.

---

## Phase 4: Test runs

Status 2026-12-18: T14, T15 and T16 are built and checked live on the fixture app.
- T14: screenshots can carry their clean (unmarked) copy. A "Markings on/off" switch shows on any screenshot that has one, in the scenario view and in before/after compares, and the choice is remembered. The full-test skill now always saves both copies (the clean one in `raw/`), and the run index records both.
- T15: the image viewer has Fit, Fit width (from the top, for long screenshots) and Actual size. The scenario and evidence grids have S/M/L tile sizes, remembered.
- T16: `scout walkthrough-import <folder>` turns a record-walkthrough recording into a test-run session: one scenario per check, its screenshots (marked + clean), the video on the first scenario. Before-after recordings become before/after pairs. A new `/scout-walkthrough` skill records and then imports. The old feature-test skill is now `/scout-full-test`, and installing removes the old copy. The video has no chapter times yet, because the trimmed video's times don't match the recorded ones.

### T14. Keep both marked and clean screenshots
- **Today:**
  - The run-app guide says to keep the unmarked original in a `raw/` folder, but the feature-test layout doesn't require it.
  - Scout never indexes or shows the clean copy.
- **Build:**
  - The skill must always save both copies.
  - The run index records both.
  - The viewer gets a Markings on/off toggle, kept as a preference.
- **Files:** cli/templates/skills/scout-full-test (run-scenario, run-index), run-app verdict-highlights, store/test-run.ts, evidence viewer.

### T15. More image size options
- **Today:** the viewer offers zoom in/out and fit only.
- **Build:**
  - Fit, fit-width and 100% presets in the viewer.
  - Small/medium/large thumbnail size in the storyboard and evidence grid, remembered.

### T16. Make a test-run session from record-walkthrough
- **Today:** "feature test" is a full plan → data → run → publish pipeline, which is heavier than what's actually done.
- **Build:**
  - A lighter path where the `record-walkthrough` skill's output (recorded steps, screenshots, video) becomes a Scout test-run session: one scenario per walkthrough section, evidence attached.
  - Keep the feature-test skill alongside it, renamed to describe its full plan → run pipeline.
  - Check record-walkthrough's output format first; it lives in the qbdvision skills.

---

## Phase 5: Code viewer

### T17. Multi-line selection for comments
- **Today:** a range only comes from dragging the gutter "+". There is no shift-click and no keyboard extend.
- **Build:**
  - Shift-click a line number to extend.
  - Shift+arrow extends from the keyboard cursor.
  - Show a live highlight of the range while choosing, and allow editing the range in the composer.
- **Files:** diff/FileDiffView.tsx, line-comments.ts.

### T18. Methods viewer (outline)
- **Today:** the Blueprint already works out each file's declarations and what changed in them.
- **Build:** an outline popover or rail on the file/diff view that lists functions and methods, marks changed ones, and scrolls to them on click. Reuse the Blueprint parser.

### T19. Collapse functions
- **Build:** fold or unfold each function, using the same declaration ranges, with "collapse unchanged functions" as a one-click option. The diff library has no folding, so this is custom.

Status 2026-12-18: T17, T18 and T19 are built and checked live on the fixture app.
- Shift+arrow already worked, so T17 added shift-click on a line number and two line fields in the comment box. The text typed so far stays when the range changes.
- The Outline button in the file card's header lists declarations, coloured like the file list (added / changed / faint for unchanged), plus removed ones struck through. Clicking one scrolls there and turns on the whole file when needed. JS/TS files only. Not shown on a commit-range view.
- Folding lives in the same menu: a fold arrow per function, "Fold unchanged" and "Unfold all". A folded function keeps its first line with an "N lines folded · Unfold" bar under it. "Fold unchanged" turns on the whole file, since unchanged functions are mostly outside the diff's hunks. There is no fold arrow in the gutter itself (the diff library has no place for one).

---

## Suggested order

1. Phase 0: T1–T4 (bugs, quick wins).
2. T5–T7.
3. Phase 2 (T8–T10), the biggest change, and it unlocks the "agent listens" loop everywhere.
4. Phase 3, which builds on T10's request and status model.
5. Phases 4–5 can run in parallel with 2–3, since they touch separate files.

## Decisions (2026-12-18)
- T3: no history → Work page.
- T7: dispose deletes the local branch only when merged, never the GitHub branch.
- T11: final dialog plus a tick per comment before posting.
- T16: keep both skills; feature-test renamed.
