---
name: scout-pr-review
description: Publish a pull request review to Scout with a plain-language summary, change tags, the PR description, its Jira tickets, and findings with reproduction evidence generated in the current Claude or Codex session. Picks the checkout first (a new worktree or this one) and runs Scout's built-in default code review when no other review skills are named. Use when the user runs /scout-pr-review, requests a PR review dashboard, or names a review skill chain to publish.
argument-hint: "<PR url> [review skills…] [--record video|screenshots|none] [--groups feature,layer,priority] [--auto] | --listen <session-id>"
---
# Publish a PR review to Scout

Generate a report in the agent session. Scout is the human review surface, with no skill picker or agent execution from this tab. Never post comments or submit a review to the PR in this workflow: the user posts the approved comments from Scout's Send step themselves (or copies them).

Use the PR specified by the user. Resolve the PR base/head and repository with the available git/GitHub tools. Review a clean checkout of that head against the PR's actual target base. Do not reset the user's work to make it clean. If PR access or reproduction setup is unavailable, explain what is missing rather than inventing it.

## Pick the checkout first

Before any review work, follow `references/pick-checkout.md` with `<PR head branch> --why "PR review"`. Review the checkout it reports; it is `<PR-checkout>` below. A new worktree is listed on Scout's Work page and linked to this review.

Create or reuse a session:

```sh
scout init --kind pr-review --repo <PR-checkout> --base <PR-base-ref> --title <PR-title> --pr <PR-URL>
scout pr-report template <session-id> --pr <PR-URL> --number <PR-number> --repository <owner/repo>
scout pr-report schema
```

If Scout already made a not-started session for this PR, `--pr` makes the new session take it over.

Save the template JSON outside the clean checkout, next to the evidence files. Preserve its entire `files` array, SHAs and fingerprints; it includes files without findings. Fill the report rather than constructing a subset of changed files.

On a follow-up pass, read `scout pr-report show <session-id>` for the previous report, human-edited wording, file feedback and private reviewer notes. Keep stable finding IDs and address those notes in the refreshed report; do not overwrite human state.

If the user names review skills, use those in the order requested, keeping each skill's name/version in `reviewers` and finding provenance in `sources`. The same schema is the adapter boundary for every reviewer; no specific implementation or vendor is required. Merge findings only when they describe the same failure, preserving all sources and a stable finding ID on refresh. Later reviewers may consume earlier results when requested. Otherwise follow `references/default-review.md` on `<PR-checkout>` against the PR base (reviewer name `default-code-review`).

## Summary, tickets and change tags

Every report carries an `overview`: it is the top of Scout's Summary tab, where the review opens.

1. **PR facts.** `scout pr-report facts <PR-URL> --repo <PR-checkout>` prints the overview's facts as JSON (title, description, author, branches, labels, draft, opened, commits) and the ticket keys named in the title, branch and body. Copy them into `overview` as they are.
2. **Jira tickets.** `/scout-development-review jira <KEY> [<KEY>…] --session <session-id>` (Skill tool) for those keys. Fill each ticket's `title` and `url` from its `Tickets:` line (null when unknown). No keys: skip this step.
3. **Summary.** Write `summary` last, after the review and reproductions, as 2 to 6 bullets that follow `/scout-conventions` (Skill tool, "Writing for reviewers"). One idea per bullet. "Approvers can now reject a change request with a reason." / "The old approval screen is removed; existing links go to the new one." / "Two findings: saving can drop the type, and the reject button shows for read-only users."
4. **Change tags.** Pick `tags` from this fixed list (the same in every Scout module), only when the diff clearly shows it:
   - What it is (usually one): `feature` adds something people can use; `fix` corrects wrong behaviour; `refactor` restructures without changing behaviour; `chore` is upkeep (renames, config, cleanup); `docs` is documentation only; `tests` is tests only or mainly.
   - What it touches (any that apply): `frontend` (browser code, UI), `backend` (server code, APIs, jobs), `database` (schema, migrations, stored data), `infra` (deploy, CI, environments, containers), `build` (build system, bundler, compiler, lint/tooling config), `dependencies` (packages added, removed or upgraded), `security` (sign-in, permissions, secrets, input that reaches queries or HTML, data exposure).
   Tag `frontend` or `backend` only when the changed files make it explicit. Never invent a tag outside the list.

## Existing PR comments

Run `scout pr-sync <session-id> --repo <PR-checkout> --pr <PR-number>` once before publishing. It saves the PR's current comment threads in the session, so when a finding makes the same point as an existing human comment, Scout offers to post it as a reply in that thread instead of a new comment. If it fails (no gh, no access), go on: posting still works, without the replies.

## Verify and publish

Reproduce every critical, high and medium finding with `/run-app reproduce` (Skill tool): pass the finding's trigger, expected and actual behaviour and the code it points at, `--session <session-id>`, `--evidence <folder next to the report>`, and `--record`/`--auto` when you have them. Findings that need the same data get the same `--setup-key`, so the data is set up once and every later finding restores its database checkpoint instead. Put the `reproduction` object it returns into the finding as is; never upgrade its status or drop its limitation. Critical/high/medium `reproduced` findings require screenshot or video evidence (videos: WebM/MP4), and every evidence item's revision must equal the report head. Do not run destructive reproduction against live data without user authorization.

```sh
scout pr-report validate <session-id> <report.json>
scout pr-report import <session-id> <report.json>
scout open <session-id>
```

Validation checks revisions, the complete file list, real diff anchors and evidence files; import copies evidence into immutable report storage and publishes the report atomically. If code changed during verification, regenerate the template for the new head and reverify affected findings. A failed import preserves the previous published report. Never edit `review/review.json` to approve proposals or overwrite human wording; human decisions belong to Scout.

With `--groups <type[,type]>` (`feature`, `layer`, `priority`), after the import run `/scout-development-review groups <session-id> <type>` (Skill tool) once per type named, so the Changes tab's Diagram view can show the change grouped that way (Claude Code only; skip it and say so elsewhere). It costs tokens: never do it without the option.

Return the session URL, the change tags, finding counts and any verification limitations. Skills remain composable in this session on the next request.

## Listen for replies on findings

With `--listen <session-id>` (no PR url), skip everything above and follow `references/listen.md`: the reviewer replies to findings from the dashboard and you answer and revise the suggested comments. After publishing, offer it in one line: "Run `/scout-pr-review --listen <session-id>` to discuss the findings from Scout."

