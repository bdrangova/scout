# Development review: apply the feedback

The session is a development review (a code change reviewed in the dashboard). `<sessionId>` is the first argument of `/scout-apply-review`. The shared rules in `SKILL.md` apply too.

## Rules
- Never commit or stage yourself; only `/open-pr` does, in step 5. Do not touch files outside the reviewed change unless a comment requires it.
- Notes, replies and journal entries follow `/scout-conventions` (Writing for reviewers).
- Follow `references/record-resolutions.md`: every comment id gets a resolution.

## Steps
0. **Choices** (`/scout-conventions`, Asking for choices). Read the feedback first. The choices:
   - **Evidence:** re-capture only the evidence that has comments (recommended), also refresh the evidence your fixes change, or re-capture nothing.
   - **Checks:** run the tests and linters for what you touch (recommended), or skip them.
   - **PR description:** update `pr-description.md` for the fixes, or leave it alone. Recommend updating when the fixes change behaviour the description covers.
   - **On approve:** ask this only when the header says `Decision: **APPROVE**`. Options: commit, push and open the PR (recommended); commit and push; commit only; or leave git alone.
1. **Checklist** (`references/record-resolutions.md`). The targets: the overall comments, each rejected file, each file comment, each evidence comment (with its timestamp), each spec comment and each extra comment. A line comment reads `- [c<n>] path:LINE > …` (`path:START-END` for a range; `(old)` means the line number is on the before side of the diff) and is followed by a fenced excerpt of the diff lines around it, so you can see the code it is about; the full line numbers are those of the file at review time. The exact diff the reviewer looked at is the `.patch` named in the feedback header (relative to `scout path <sessionId>`).
2. For each comment, open the file(s) it concerns and make the change, or work out why it should not change. A rejected file's comment is the required change. For evidence comments, fix the behaviour and re-capture the screenshot or recording, with `/run-app capture --session <sessionId> --as <same name>` (the same name keeps the reviewer's comment attached). For overall comments, apply the cross-cutting change everywhere it applies.
3. Run the repository's tests and linters for what you touched (for example `npx vitest run <paths>`, `npx prettier --check`, `npx eslint <paths>`). Fix the failures you introduced.
4. Record a resolution for every comment as `references/record-resolutions.md` says. For a line comment, cite the line in the note (`path:LINE`, as the feedback names it, plus the new line number if it moved).
4a. A comment that quotes a Scout note (`> Re Scout note j<n> (kind): title` above its body, from a reply on the journal) is about that note's decision. After you address it: if the decision changed, add a new entry that replaces the note with `scout journal add <sessionId> --kind decision --title "…" --body "…" --file <path> --line <n> --supersedes j<n>` (keep the kind, anchor it at the new code, say what changed and why); otherwise add an `implementation` entry anchored at the line of the fix that explains it. Mention the new id in the resolution note.
4b. If the feedback has a `## GitHub PR comments` section: call `/scout-pr-comments <sessionId>` through the Skill tool for those comments: it syncs them, changes the code, records each outcome with a proposed reply, follows the `## PR comment instructions and replies` section (the user's own words per comment) and runs `scout pr-reply` only when approved replies are listed. Run no `scout pr-*` command, `gh` or `git push` for them yourself and never resolve GitHub threads.
4c. When the step 0 answer says to update the PR description: `/open-pr --description-only --session <sessionId> --refresh`.
5. PR step, only when the step 0 answer allows it (with `--auto`: commit, push and open the PR), when the feedback header says `Decision: **APPROVE**` and every comment is now resolved. If any comment stays open, do not open a PR and say why. Other decisions never commit, push or open a PR.
   Run `/open-pr --session <sessionId>`: add `--no-pr` for "commit and push", `--commit-only` for "commit only".
6. Finish with the table from `references/record-resolutions.md`, anything skipped by choice, the PR URL when one was opened or found, then the dashboard URL from the session line above.
