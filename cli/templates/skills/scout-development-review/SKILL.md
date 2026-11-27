---
name: scout-development-review
description: Open (or refresh) a Scout session for the current implementation and fill it with evidence (screenshots, recordings), the Jira snapshot, plan docs, extra artifacts, the journal and a PR description so the developer can review the live working tree in the dashboard. Use when the user says "publish for review", "send this to review", runs /scout-development-review, or when a ticket implementation is complete. Also runs on its own as `journal` (use it while you work whenever you make a non-obvious implementation choice, pick between approaches, work around a constraint or accept a tradeoff, or when the user says "journal this"), `jira` (save tickets into the session) and `groups` (group a change's files for the dashboard's Diagram view).
argument-hint: "[--ticket KEY[=url]] [--base REF] [--title TEXT] [--new] [--full] [--record video|screenshots|none] [--groups feature,layer,priority] [--auto] | journal [text] [--session <id>] [--files <path,…>] [--summaries-only] | jira <KEY>[=url]… --session <id> | groups <sessionId> <feature|layer|priority>"
allowed-tools: Bash(scout *) Bash(git status *) Bash(git diff *) Bash(git log *) Bash(git rev-parse *) Bash(npx playwright *) Read Write Edit Glob Grep AskUserQuestion mcp__playwright__* mcp__atlassian__getJiraIssue mcp__atlassian__getAccessibleAtlassianResources Skill
---
# Publish the current work for review

Repo state: !`git status --short --branch | head -40`
Review session for this branch (if any): !`scout status --repo "${CLAUDE_PROJECT_DIR}" --format brief`

Arguments: $ARGUMENTS

## Modes
The first word of the arguments picks the mode; anything else is the publish flow below. Read the reference first, it is the whole procedure.
- `journal [text] …`: `references/journal.md`. Notes a reviewer reads next to the diff; with no text it backfills the branch.
- `jira <KEY>[=url] … --session <id>`: `references/jira-snapshot.md`. Saves tickets into the session's spec folder.
- `groups <sessionId> <type>`: `references/blueprint-groups.md`. Saves a logical grouping of the change for the Changes tab's Diagram view.

## How the dashboard works
The dashboard reads the repository working tree live: every file changed against the base branch
(default `origin/master`, then `master`, `origin/main`, `main`) is shown as it is on disk, including
uncommitted and untracked files. There is no publish or snapshot step. Evidence, spec, extras and the
PR description are plain files you write into the session folder; the dashboard picks them up as
soon as they land and updates while you keep working. Test runs recorded from this checkout, or the same repository and branch (`/scout-feature-test`), also show in the session's Evidence tab.

## Rules
- Never commit, stage, stash or modify repository files in this skill. Write only into the session folder returned by step 1.
- Use absolute paths for every file you write. Never write into the repo's `.claude/` or `plans/`.
- If a step's tool is unavailable (no Atlassian connector, no browser tool), skip it and list it under "Not captured" in the PR description.
- **Checking against the app.** Reproduce a problem or verify a fix with `/run-app reproduce` (Skill tool; `--session <sessionId>`, `--verify-fix` for a fix, `--record`/`--auto` when you have them). Only its `reproduced` status or a verified fix counts as verified. Plain captures go through `/run-app capture` (step 4).
- Step 0 and auto mode follow `/scout-conventions` (Skill tool, "Asking for choices"). Load it before writing captions and descriptions too ("Writing for reviewers"); the helper modes load it themselves.
- Add, replace and remove session files with `scout artifact add|remove`, never by hand: it copies the file and keeps the folder's `index.json` in step.

## Refresh mode
A reused session (`"reused": true` in step 1) without `--full` refreshes only what `scout publish-log diff <id> --json` reports, fixes from `/scout-apply-review` included. Read `references/refresh-mode.md` for the fields; each step below says what it does in refresh mode. Step 10 always rewrites the log.

## Steps
0. **Choices** (`references/publish-choices.md`): the proposals for base, session mode, Jira, spec files, evidence, extras, journal and PR description, asked as one question. Leave out what the arguments already answer.
1. **Session.** Run
   `scout init --repo "$PWD" --title "<KEY>: <short title>" --ticket <KEY>=<ticket url> --agent-session "${CLAUDE_SESSION_ID}" [--base <REF>] [--new]`
   where KEY comes from the arguments, the branch name or the conversation. It reuses the latest session for this branch, even after an approved review, unless `--new` is given: approved files stay approved and only the files changed since come back for review, the overall decision resets, comments and resolutions stay. An archived session is never reused. Pass `--base <REF>` only when the branch is not based on master. Note the printed `id`, `dir` and `url`.
2. **Jira snapshot.** Follow `references/jira-snapshot.md` for `<KEY>[=<url>] --session <id>`: it saves `jira-<KEY>.md` into the spec folder. Refresh mode: skip unless the snapshot is missing, the ticket key changed, or the arguments ask for a fresh one.
3. **Spec documents.** For each plan or spec Markdown file you worked from (for example under `plans/`, or the paths the user gave): `scout artifact add <id> spec <absolute path> --type markdown --title "<its first heading>"` (it records where the original lives). A design artifact HTML: `scout artifact add <id> spec <file> --as design.html --type artifact --title "<design title>" --url <artifact url>`. Refresh mode: add a document again only when the original changed since the copy, or when it is new.
4. **Evidence.** For each user-visible change, `/run-app capture <what to capture> --session <id>` (Skill tool, with `--record` when you have it). Keep the coverage it returns (which repository files each capture covers) for the log in step 10. Refresh mode: re-capture `evidenceToRecapture` with `--as <same name>` (skip `refreshedEvidence`), capture new evidence for user-visible changes nothing covers yet, and remove `evidenceToDelete` (`scout artifact remove <id> evidence <file>`). Leave every other file untouched.
5. **Extras.** Markdown explainers (`*.md`), artifact HTML (`*.html`) and Mermaid diagrams (`*.mmd`) that help the reviewer (for example a component or data-flow graph; they show in the Spec tab with the documents): `scout artifact add <id> extras <file> --title "<title>"`. Note the files each extra describes, as for evidence. Refresh mode: regenerate only `extrasToRegenerate`, and add new ones only for areas none of them cover.
6. **Journal.** Follow `references/journal.md` as `--session <id>` with no text: it backfills summaries for changed files and the decisions from this conversation that are not logged yet. Add `--summaries-only` when the user chose summaries only. Refresh mode: add `--files <the changed set>`.
7. **PR description.** `/open-pr --description-only --session <id>` (Skill tool). `/scout-apply-review` opens the PR from the same file. Refresh mode: add `--refresh`, so only the sections the changed set affects are edited and the user's edits stay.
8. Report the dashboard URL printed by step 1, the number of evidence files and anything you could not capture. In refresh mode, list what you refreshed, added and deleted, and say that the rest was kept. Remind the user that the dashboard updates live as files change; there is nothing to publish.
9. **Blueprint groups** (only with `--groups`; it costs tokens, so never on your own). For each type named (`feature`, `layer`, `priority`, comma-separated), in that order, follow `references/blueprint-groups.md` for `<id> <type>`. It runs after the journal so the groups can lean on its summaries. In refresh mode, run it again only for a type named in the arguments. Mention the grouped views in the report of step 8.
10. **Publish log.** Write the coverage you noted to a JSON file, `{ "evidence": { "trial-bar-admin.png": ["<repo path>"] }, "extras": { "components.mmd": ["<repo path>"] } }` (only the entries you added or changed in refresh mode), and run `scout publish-log write <id> --coverage <file>`. It stores the current file hashes and head next to that coverage.
