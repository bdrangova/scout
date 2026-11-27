# Publish: refresh mode
A first publish writes everything. When step 1 reuses a session (`"reused": true`) and neither `--full` nor the step 0 answer asks for a full rewrite, run `scout publish-log diff <id> --json` and refresh only what it reports; this includes the fixes `/scout-apply-review` made. Everything else stays as it is.
- `first: true` (no log yet): publish everything.
- `changed`, `added`, `dropped`: the repository files that moved since the last publish. Empty and nothing in the arguments asks for more: change nothing, and say so in step 8.
- `evidenceToRecapture`, `evidenceToDelete`, `extrasToRegenerate`: from the coverage the last publish logged.
- `refreshedEvidence`: evidence `/scout-apply-review` already re-captured since then. Keep it; update only its caption and description if they no longer match.
Each step of the publish flow in `SKILL.md` says what it does in refresh mode. Step 10 always rewrites the log.

