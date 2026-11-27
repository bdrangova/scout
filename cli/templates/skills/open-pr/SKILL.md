---
name: open-pr
description: Write the PR description of a Scout session (following the repository's PR template when it has one), commit the session's reviewed files, push the branch and open (or find) its GitHub pull request with that description. `--description-only` writes or updates just the description (pr-description.md in the session folder). Called by scout-apply-review when a review is approved and by scout-development-review for the description; also use it when the user runs /open-pr, asks for a PR, or asks to update the PR description.
argument-hint: "[--session <id>] [--commit-only|--no-pr] [--description-only] [--refresh]"
allowed-tools: Bash(scout status *) Bash(scout path *) Bash(scout publish-log *) Bash(git status *) Bash(git diff *) Bash(git log *) Bash(git rev-parse *) Bash(git add *) Bash(git commit *) Bash(git push *) Bash(gh pr create *) Bash(gh pr view *) Read Write Edit Glob Skill
---
# Open the PR

Arguments: $ARGUMENTS

`--description-only` (with `--refresh` to edit an existing file in place): write or update the description as `references/pr-description.md` says, report it, and stop. Without it, the steps below run, and step 0 writes the description when the session has none yet.

## Rules
- Stage only the files of the session's change, never `git add -A`.
- Never `--no-verify`, amend or force-push. Let pre-commit and review gates run; fix what they report, or stop and report.
- If `gh` is missing or not authenticated, or the push is rejected: stop and report exactly what failed and the commands the user can run. Do not work around it.
- `--commit-only` stops after the commit; `--no-pr` stops after the push.

## Steps
0. **Description.** When `<session dir>/pr-description.md` does not exist, write it as `references/pr-description.md` says. When it exists, keep it (the user may have edited it), unless `--refresh` is given.
1. **Commit.** `git status`: if the session's changes are uncommitted, stage those files and commit with a concise message in the repo's convention (see `git log`).
2. **Push** the current branch if it has no upstream or is ahead: `git push -u origin <branch>`, never force.
3. **PR.** If `gh pr view` shows a PR for the branch, report its URL. Otherwise `gh pr create --base <session base branch, without the origin/ prefix> --head <branch> --title "<ticket key> <session title>" --body-file "$(scout path <id>)/pr-description.md"`.
4. **Report** the description (written, kept or updated), the commit, the push and the PR URL, or what stopped it.
