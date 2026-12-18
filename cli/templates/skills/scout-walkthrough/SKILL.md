---
name: scout-walkthrough
description: Record a walkthrough of the app and review it in Scout - runs /record-walkthrough (screenshots with and without pass/fail marks, an MP4, a results file), then imports the recording as a Scout test-run session where every check is its own scenario, and gives the session link. The lighter path next to /scout-full-test, with no plan, no test data setup and no per-scenario recordings. Use when the user runs /scout-walkthrough, or asks to record a walkthrough, a demo or a before and after and review or share it in Scout.
argument-hint: "<what to walk through | steps file or ticket> [--before-after] [--session <id>]"
allowed-tools: Bash(scout *) Bash(git rev-parse *) Bash(ls *) Read Glob Grep Skill AskUserQuestion
---
# Walkthrough

Arguments: $ARGUMENTS

Record the app with `/record-walkthrough`, then open the recording in Scout as a test-run session at `/t/<id>`: one scenario per check, with its screenshots (marked and unmarked) and the video. For the full pipeline (plan, test data, a recording per scenario) use `/scout-full-test`.

## Rules
- Follow `/scout-conventions` (Skill tool) for any text a reviewer reads and for "Asking for choices".
- Never commit, stage or change application code. The recording goes in a scratch folder outside the repository, not in the run folder.
- Report what the recording shows, never more. A failing check is a result: import it as it is.
- Never invent or print a password; `/record-walkthrough` has its own sign-in rule.

## Steps
1. **Record.** Run `/record-walkthrough` (Skill tool) with the user's request (`--before-after` means its before-after mode). Pass `--marks shots` so each screenshot exists twice, clean and marked, and keep the other defaults. Output into a scratch folder, for example `<scratch>/walkthrough-<short name>`. Do not stop at its report: the evidence still has to reach Scout.
2. **Check it.** `results.md` and `run/results.json` (or `before/` and `after/` in before-after mode) must exist. Stop and say so when the run ended in a setup problem (exit 2) or a half run.
3. **Import.** From the checkout:
   `scout walkthrough-import "<out folder>" --repo "$(git rev-parse --show-toplevel)" --json`
   Add `--title "<title>"` when `results.md` has no useful heading, `--feature "<name>"` when the work has a feature name, `--session <id>` to put the recording into an existing test-run session (it replaces that session's scenarios), and `--mode fix` for a before-after recording of a bug fix (the default `change` is for refactors and redesigns). It copies the recording into the session's run folder, so the scratch folder can be deleted after.
4. **Report** the link `url` (the dashboard page is `/t/<id>`), each scenario as 🟢, 🔴 or 🔵 (blocked) with one line on what it checked, and anything that did not go in (a missing video, a step that errored). Warnings the import prints about missing files are worth one line.
