---
name: scout-full-test
description: Test a feature in the browser end to end and publish the run to the Scout dashboard (/t/<id>) - picks the checkout, opens a test-run session (the run lives in Scout's session folder), brings in the test plan, prepares and checkpoints the data, runs every test step and edge case as its own recorded scenario with verdict-coloured evidence, converts the videos and publishes plan, data setup and results. Single stages run on their own as `plan`, `data` and `run` (republish the plan, the data setup or the results of an existing run). Use when the user runs /scout-full-test, asks to test a feature in the browser, says "publish the test plan", "publish the data setup" or "publish the test run", or when /scout-apply-review needs a scenario re-run.
argument-hint: "<feature or topics to test> [--plan <test-plan.md>] [--session <id>] [--only S3,S5] [--record video|screenshots] [--auto] | plan|data|run <session id> [--auto]"
allowed-tools: Bash(scout *) Bash(git status *) Bash(git rev-parse *) Bash(git worktree *) Bash(ls *) Bash(npx playwright *) Read Write Edit Glob Grep Skill AskUserQuestion mcp__playwright__*
---
# Feature test

Arguments: $ARGUMENTS

## Stages
When the first word is `plan`, `data` or `run` and the second is a session id, run only that stage on that existing run and stop. Read the reference first, it is the whole procedure; it publishes to the same run and page (`/t/<id>`) as step 4, 6 or 10 below.
- `plan <id>`: `references/test-plan.md`. Publishes the plan: title, scenario skeleton with steps, plan panels.
- `data <id>`: `references/data-setup.md`. Publishes the data setup: steps, setup videos and screenshots, snapshot path.
- `run <id>`: `references/test-run.md`. Publishes the results: per-scenario status, layers, steps, evidence, logs, gaps, bugs, summary panels. Rerunning refreshes only what changed and reports which verdicts are now stale.
Anything else is the whole flow below.

## The whole flow
Every test step and every edge case is a **scenario** that is run, checked and recorded while it happens: approach, action and result on screen, on video and in screenshots. A step is not done until its outcome was on screen in the recording and in a screenshot. A run with a missing or broken video is a failed run: fix the recording and run the scenario again.

The run lives in the Scout session (`scout path <id> run`), never in the repository. `references/run-index.md` explains the folder, the `test-run.json` index and how it is written:
```
run/
  test-run.json         Scout's index (written only by the publish stages)
  steps.md              scenario index, data-setup notes, one section per scenario, summary
  plan/test-plan.md     copy of the test plan
  bugs/<slug>/          bugs found or referenced
  logs/                 state dumps, flag state, notes
  data-setup/{videos,screenshots}/
  scenarios/s<N>-<slug>/{videos,screenshots}/
```

## Rules
- Step 0 and auto mode follow `/scout-conventions` (Skill tool, "Asking for choices"); when this flow has `--auto`, pass it on to every stage.
- Never commit, stage or change application code. Write only into the run folder and your scratch folder.
- Report what happened, never more: a scenario you could not run is blocked, an unclear outcome is uncertain.
- Every screenshot is saved twice, marked and unmarked (`raw/` beside it), and the index records both (`references/run-scenario.md`).
- Never invent or log a password; the repository's test-data skill says where credentials come from.

## Steps
0. **Choices.** Work out first: the scenarios (from the plan, else from the request: one per test step and per edge case), the plan file, the data you need and its setup key, the recording mode, whether to publish. The preview lists them; on "Let me choose" ask about the plan file, scenarios to leave out and the data.
1. **Checkout.** Test from the same checkout (or the same repository and branch) as the development session of this work, so the run also shows in that session's Evidence tab. Follow `scout-pr-review/references/pick-checkout.md` (in the sibling skill's folder) with `<branch to test> --why "feature test"`. A new worktree must run from its own session: it tells the user to open one there and run `/scout-full-test` again, and you stop.
2. **App.** `/run-app` (with `--record` when given). Not running: stop and say why.
3. **Session.** New run: `scout init --kind test-run --repo "$(git rev-parse --show-toplevel)" --title "<feature: short title>" --agent-session "${CLAUDE_SESSION_ID}" --format json` (add `--feature`/`--area` when the plan's folder names them). With `--session <id>` (a re-run), reuse that run instead. Note `id`, `url` (the dashboard is `/t/<id>`) and the run folder.
4. **Plan.** The plan is `--plan`, the plan you worked from in this conversation, or a `test-plan.md` the user names. Copy it in with `scout run-file add <id> plan <file>`. Without one, write a short `test-plan.md` in your scratch folder from the request (Summary, then a scenario table: id, title, steps with action and expected) and add that. Then publish it: `references/test-plan.md` for `<id>`, so the dashboard shows the scenarios as planned. Start `steps.md` with a "Scenario index" table: id · title · result (filled in as you go).
5. **Recording check.** "Before the first recording" in `run-app/references/recording.md`: browser size, encoder and a test recording, before any test work.
6. **Data.** `references/prepare-test-data.md` with `--session <id> [--setup-key <key>]`. Then publish it: `references/data-setup.md` for `<id>`.
7. **Scenarios.** For each scenario (only `--only` ones on a re-run), `references/run-scenario.md` with `--session <id> S<N> <title> --checks "<what to verify>" --restore <checkpoint key>`. Update the scenario index row after each one. A failed scenario does not stop the run.
8. **Bugs.** For each failure that is a bug, write `<run>/bugs/<slug>/<slug>.md` (title, steps to reproduce, expected, actual, the scenario id, the evidence paths) following `/scout-conventions` ("Writing for reviewers"). A bug folder that already exists in the repository and that this run confirms: `scout run-file add <id> bug <folder>`.
9. **Wrap-up.**
   - `scout video check <run>/scenarios <run>/data-setup` and fix or re-run any scenario whose video is missing.
   - `scout video mp4 <run>`; report a video that could not convert.
   - Finish `steps.md`: feature tested, date, test-data summary, the filled scenario index (🟢/🔴/🔵), bugs with steps to reproduce, and what could not be provisioned or checked.
10. **Publish.** `references/test-run.md` for `<id>`.
11. **Report** the dashboard URL `/t/<id>` (and that it also shows in the branch's development session, Evidence tab), every scenario as 🟢, 🔴 or 🔵 with the reason for each 🔴 and 🔵, the bugs, and anything you could not check.
